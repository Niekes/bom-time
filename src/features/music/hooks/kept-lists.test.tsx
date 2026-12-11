// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

// The phone's noted Kept Lists, as the store would keep them
const phone = vi.hoisted(() => ({ stored: [] as unknown }));
const store = vi.hoisted(() => ({
  playingCopy: vi.fn<() => string | null>(() => null),
  readKeptLists: vi.fn<() => Promise<unknown>>(() => Promise.resolve(phone.stored)),
  writeKeptLists: vi.fn<(lists: unknown) => Promise<void>>((lists) => {
    phone.stored = lists;
    return Promise.resolve();
  }),
}));
vi.mock("@/features/music/api/kept-list-store", () => store);

const local = vi.hoisted(() => ({
  keepAllLocally: vi.fn<(metas: { videoId: string }[]) => Promise<void>>(() => Promise.resolve()),
  removeCopiesOf: vi.fn<(videoId: string) => Promise<void>>(() => Promise.resolve()),
  removeAllLocalCopies: vi.fn<() => Promise<void>>(() => Promise.resolve()),
}));
vi.mock("@/features/music/hooks/use-local-copies", () => local);

const api = vi.hoisted(() => ({
  fetchSaved: vi.fn<(url: string) => Promise<unknown[]>>(),
  fetchWholePlaylist: vi.fn<(url: string) => Promise<unknown>>(),
}));
vi.mock("@/features/music/api/saved-entries", () => api);

// Who the page's session hook says is signed in; undefined while it does not know yet
const hook = vi.hoisted(() => ({ user: "u1" as string | undefined }));
const session = vi.hoisted(() => ({ userId: "u1" as string | null, down: false }));
vi.mock("@/lib/auth-client", () => ({
  authClient: {
    useSession: () => ({ data: hook.user === undefined ? null : { user: { id: hook.user } } }),
    getSession: () =>
      session.down
        ? Promise.reject(new Error("offline"))
        : Promise.resolve({ data: session.userId ? { user: { id: session.userId } } : null }),
  },
}));

let kept: typeof import("@/features/music/hooks/kept-lists");
beforeEach(async () => {
  phone.stored = [];
  vi.resetModules();
  kept = await import("@/features/music/hooks/kept-lists");
  session.userId = "u1";
  session.down = false;
  hook.user = "u1";
});

afterEach(() => {
  vi.clearAllMocks();
});

// Each video by its own channel, which is not the Playlist's owner
const video = (videoId: string) => ({
  videoId,
  title: videoId,
  author: "Artist",
  lengthSeconds: 60,
});
const meta = (videoId: string, author = "Artist") => ({
  ...video(videoId),
  author,
  kind: "audio" as const,
});
const playlist = (listed: string[], playable = listed) => ({
  playlist: { playlistId: "PL1", title: "List", author: "Owner", videos: playable.map(video) },
  listed,
});
// The ids of the lists this phone keeps, not those it stopped
const live = () => kept.keptLists().flatMap((list) => (list.stopped ? [] : [list.id]));
const removed = () => local.removeCopiesOf.mock.calls.map(([videoId]) => videoId);

describe("a Kept List follows its list", () => {
  it("copies a video that joined, under its own channel, and deletes one that left", async () => {
    await kept.keepList("PL1", [meta("a"), meta("b")]);
    api.fetchWholePlaylist.mockResolvedValue(playlist(["a", "c"]));

    await kept.followKeptLists();

    expect(removed()).toEqual(["b"]);
    expect(local.keepAllLocally).toHaveBeenLastCalledWith([meta("a"), meta("c")]);
  });

  it("keeps a video another Kept List still holds, and one still listed that cannot play", async () => {
    await kept.keepList("PL1", [meta("a"), meta("b"), meta("x")]);
    await kept.keepList("PL2", [meta("b")]);
    api.fetchWholePlaylist.mockImplementation((url) =>
      Promise.resolve(url.endsWith("PL1") ? playlist(["x"], []) : playlist(["b"])),
    );

    await kept.followKeptLists();

    expect(removed()).toEqual(["a"]);
  });

  it("changes nothing when the list cannot be read", async () => {
    await kept.keepList("PL1", [meta("a")]);
    api.fetchWholePlaylist.mockRejectedValue(new Error("404"));

    await kept.followKeptLists();

    expect(removed()).toEqual([]);
  });

  it("leaves the Playing copy until the next check, and holds it till then", async () => {
    await kept.keepList("PL1", [meta("a")]);
    api.fetchWholePlaylist.mockResolvedValue(playlist([]));
    store.playingCopy.mockReturnValue("a");

    await kept.followKeptLists();
    expect(removed()).toEqual([]);
    expect(kept.holds(kept.keptLists(), "a")).toBe(true);

    store.playingCopy.mockReturnValue(null);
    await kept.followKeptLists();
    expect(removed()).toEqual(["a"]);
  });
});

describe("a list not read whole", () => {
  it("copies what joined but deletes nothing, for a Playlist longer than Music plays", async () => {
    await kept.keepList("PL1", [meta("a")]);
    api.fetchWholePlaylist.mockResolvedValue({ ...playlist(["b"]), listed: null });

    await kept.followKeptLists();

    expect(removed()).toEqual([]);
    expect(local.keepAllLocally).toHaveBeenLastCalledWith([meta("b")]);
    expect(kept.holds(kept.keptLists(), "a")).toBe(true);
  });

  it("deletes nothing when the Favourites fill a whole page, as older ones may be past it", async () => {
    await kept.keepList("WL", [meta("old")]);
    const page = Array.from({ length: 200 }, (_, n) => ({
      ...video(`v${String(n)}`),
      author: "Rick",
      authorId: "UC1",
    }));
    api.fetchSaved.mockResolvedValue(page);

    await kept.followKeptLists();

    expect(removed()).toEqual([]);
  });
});

describe("kept Favourites", () => {
  it("are each user's own: one user's keeping leaves the other's alone", async () => {
    await kept.keepList("WL", [meta("a")]);
    session.userId = "u2";
    await kept.keepList("WL", [meta("b")]);
    await kept.adoptList("WL", [meta("c")]);

    expect(kept.keptLists()).toEqual([
      { id: "WL", userId: "u1", videoIds: ["a"] },
      { id: "WL", userId: "u2", videoIds: ["b"] },
    ]);
  });

  it("are not noted when it cannot tell who is signed in", async () => {
    session.down = true;
    await kept.keepList("WL", [meta("a")]);
    await kept.adoptList("WL", [meta("a")]);
    await kept.stopKeeping("WL");

    expect(kept.keptLists()).toEqual([]);
    expect(local.keepAllLocally).toHaveBeenCalledOnce();
  });

  it("follows kept Favourites only while the user who kept them is signed in", async () => {
    await kept.keepList("WL", [meta("a", "Rick")]);
    api.fetchSaved.mockResolvedValue([{ ...video("b"), author: "Rick", authorId: "UC1" }]);

    session.userId = "u2";
    await kept.followKeptLists();
    session.userId = null;
    await kept.followKeptLists();
    expect(api.fetchSaved).not.toHaveBeenCalled();

    session.userId = "u1";
    await kept.followKeptLists(["WL"]);
    expect(removed()).toEqual(["a"]);
    expect(local.keepAllLocally).toHaveBeenLastCalledWith([
      { ...meta("b", "Rick"), authorId: "UC1" },
    ]);
  });
});

describe("the phone remembers its Kept Lists", () => {
  it("follows the lists noted before the app opened", async () => {
    phone.stored = [{ id: "PL1", userId: null, videoIds: ["a"] }];
    api.fetchWholePlaylist.mockResolvedValue(playlist([]));

    await kept.followKeptLists();

    expect(removed()).toEqual(["a"]);
  });
});

describe("the phone's noted Kept Lists, unreadable", () => {
  it("counts none when the storage fails or holds something else", async () => {
    store.readKeptLists.mockRejectedValueOnce(new Error("no storage"));
    await kept.followKeptLists();
    expect(kept.keptLists()).toEqual([]);

    vi.resetModules();
    kept = await import("@/features/music/hooks/kept-lists");
    phone.stored = { id: "PL1" };
    await kept.followKeptLists();
    expect(kept.keptLists()).toEqual([]);
    expect(api.fetchWholePlaylist).not.toHaveBeenCalled();
  });
});

describe("stopKeeping", () => {
  it("does nothing for a list this phone does not keep", async () => {
    await kept.stopKeeping("PL1");
    expect(local.removeCopiesOf).not.toHaveBeenCalled();
  });

  it("stays stopped when stopped during a check", async () => {
    await kept.keepList("PL1", [meta("a"), meta("b")]);
    api.fetchWholePlaylist.mockResolvedValue(playlist(["a"]));
    let deleted = () => {};
    local.removeCopiesOf.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          deleted = resolve;
        }),
    );

    const check = kept.followKeptLists();
    await vi.waitFor(() => {
      expect(local.removeCopiesOf).toHaveBeenCalledWith("b");
    });
    const stopping = kept.stopKeeping("PL1");
    deleted();
    await Promise.all([check, stopping]);

    expect(live()).toEqual([]);
    expect(local.keepAllLocally).toHaveBeenCalledOnce();
  });
});

describe("stopKeeping: what it leaves", () => {
  it("deletes the list's copies except those another Kept List holds, and notes it stopped", async () => {
    await kept.keepList("PL1", [meta("a"), meta("b")]);
    await kept.keepList("PL2", [meta("b")]);

    await kept.stopKeeping("PL1");

    expect(removed()).toEqual(["a"]);
    expect(live()).toEqual(["PL2"]);
    // Noted on the phone too, for the next time the app opens
    await vi.waitFor(() => {
      expect(phone.stored).toEqual([
        { id: "PL2", userId: null, videoIds: ["b"] },
        { id: "PL1", userId: null, videoIds: [], stopped: true },
      ]);
    });
  });

  it("takes up a list already wholly on the phone, once", async () => {
    await kept.adoptList("PL1", [meta("a")]);
    await kept.adoptList("PL1", [meta("b")]);

    expect(kept.keptLists()).toEqual([{ id: "PL1", userId: null, videoIds: ["a"] }]);
    expect(local.keepAllLocally).not.toHaveBeenCalled();
  });

  it("is never taken up again on its own, only by a tap", async () => {
    await kept.keepList("PL1", [meta("a")]);
    await kept.stopKeeping("PL1");

    await kept.adoptList("PL1", [meta("a")]);
    expect(live()).toEqual([]);

    await kept.keepList("PL1", [meta("a")]);
    expect(live()).toEqual(["PL1"]);
  });
});

describe("deleteEverything", () => {
  it("stops every Kept List, the other user's Favourites too, and deletes every copy at once", async () => {
    await kept.keepList("PL1", [meta("a")]);
    await kept.keepList("WL", [meta("b")]);
    session.userId = "u2";
    await kept.keepList("WL", [meta("c")]);

    await kept.deleteEverything();

    expect(local.removeAllLocalCopies).toHaveBeenCalledOnce();
    expect(local.removeCopiesOf).not.toHaveBeenCalled();
    const stopped = (id: string, userId: string | null) => ({
      id,
      userId,
      videoIds: [],
      stopped: true,
    });
    const all = [stopped("PL1", null), stopped("WL", "u1"), stopped("WL", "u2")];
    expect(kept.keptLists()).toEqual(all);
    // Noted on the phone too: none is taken up again, now or when the app next opens
    await vi.waitFor(() => {
      expect(phone.stored).toEqual(all);
    });
    await kept.followKeptLists();
    await kept.adoptList("PL1", [meta("a")]);
    expect(live()).toEqual([]);
    expect(local.keepAllLocally).toHaveBeenCalledTimes(3);
  });
});

describe("deleteEverything, beside a check", () => {
  it("does not wait for a check that runs, and that check copies nothing after it", async () => {
    await kept.keepList("PL1", [meta("a")]);
    let read = (_list: unknown) => {};
    api.fetchWholePlaylist.mockReturnValueOnce(
      new Promise((resolve) => {
        read = resolve;
      }),
    );
    const check = kept.followKeptLists();
    await vi.waitFor(() => {
      expect(api.fetchWholePlaylist).toHaveBeenCalled();
    });

    // Done though the list is still being read, which may take long without a good network
    await kept.deleteEverything();
    expect(local.removeAllLocalCopies).toHaveBeenCalledOnce();
    read(playlist(["a", "b"]));
    await check;

    // Only keepList copied
    expect(local.keepAllLocally).toHaveBeenCalledOnce();
    expect(live()).toEqual([]);
  });

  it("fails when the phone refuses", async () => {
    await kept.keepList("PL1", [meta("a")]);
    local.removeAllLocalCopies.mockRejectedValueOnce(new Error("refused"));

    await expect(kept.deleteEverything()).rejects.toThrow("refused");
  });
});

describe("stopKeeping: the Playing copy", () => {
  it("stays kept when kept again while the next check deletes the copy left behind", async () => {
    await kept.keepList("PL1", [meta("a")]);
    store.playingCopy.mockReturnValue("a");
    await kept.stopKeeping("PL1");
    store.playingCopy.mockReturnValue(null);
    let deleted = () => {};
    local.removeCopiesOf.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          deleted = resolve;
        }),
    );

    const check = kept.followKeptLists();
    await vi.waitFor(() => {
      expect(local.removeCopiesOf).toHaveBeenCalledWith("a");
    });
    await kept.keepList("PL1", [meta("a")]);
    deleted();
    await check;

    expect(live()).toEqual(["PL1"]);
  });

  it("leaves the Playing copy, and the next check deletes it", async () => {
    await kept.keepList("PL1", [meta("a")]);
    store.playingCopy.mockReturnValue("a");
    await kept.stopKeeping("PL1");
    expect(removed()).toEqual([]);
    expect(kept.holds(kept.keptLists(), "a")).toBe(true);

    store.playingCopy.mockReturnValue(null);
    await kept.followKeptLists();
    await kept.followKeptLists();

    expect(removed()).toEqual(["a"]);
    expect(kept.holds(kept.keptLists(), "a")).toBe(false);
    expect(api.fetchWholePlaylist).not.toHaveBeenCalled();
  });
});

describe("when things fail", () => {
  it("skips kept Favourites when it cannot tell who is signed in", async () => {
    await kept.keepList("WL", [meta("a")]);
    session.down = true;

    await kept.followKeptLists();

    expect(api.fetchSaved).not.toHaveBeenCalled();
  });

  it("goes on with the next list when one check fails, and keeps a list the phone could not note", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    store.writeKeptLists.mockRejectedValueOnce(new Error("full"));
    await kept.keepList("PL1", [meta("a")]);
    await kept.keepList("PL2", [meta("b")]);
    api.fetchWholePlaylist.mockResolvedValue(playlist([]));
    local.removeCopiesOf.mockRejectedValueOnce(new Error("no storage"));

    await kept.followKeptLists();

    expect(removed()).toEqual(["a", "b"]);
    expect(error).toHaveBeenCalledWith("Kept Lists not saved", expect.any(Error));
    expect(error).toHaveBeenCalledWith("Kept List check stopped", expect.any(Error));
  });
});

describe("useIsKept", () => {
  it("tells nothing until the noted lists are read and the user known, then whether it keeps the list", async () => {
    session.userId = "u1";
    const playlist1 = renderHook(() => kept.useIsKept("PL1"));
    expect(playlist1.result.current).toBeNull();
    await kept.keepList("PL1", [meta("a")]);
    await vi.waitFor(() => {
      expect(playlist1.result.current).toBe(true);
    });

    const favourites = renderHook(() => kept.useIsKept("WL"));
    expect(favourites.result.current).toBe(false);
    hook.user = undefined;
    favourites.rerender();
    expect(favourites.result.current).toBeNull();
  });
});

describe("useKeptLists and useFollowKeptLists", () => {
  it("shows the Kept Lists, none on the server", async () => {
    const { result } = renderHook(() => kept.useKeptLists());
    await kept.keepList("PL1", [meta("a")]);
    await vi.waitFor(() => {
      expect(result.current.map((list) => list.id)).toEqual(["PL1"]);
    });

    const Lists = () => `${String(kept.useKeptLists().length)} ${String(kept.useIsKept("PL1"))}`;
    expect(renderToString(<Lists />)).toBe("0 null");
  });

  it("checks when the app opens and comes back to the front, only with a network", async () => {
    await kept.keepList("PL1", [meta("a")]);
    api.fetchWholePlaylist.mockResolvedValue(playlist(["a"]));
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);

    renderHook(() => {
      kept.useFollowKeptLists();
    });
    await vi.waitFor(() => {
      expect(api.fetchWholePlaylist).toHaveBeenCalledOnce();
    });
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.waitFor(() => {
      expect(api.fetchWholePlaylist).toHaveBeenCalledTimes(2);
    });

    const hidden = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    hidden.mockRestore();
    online.mockReturnValue(false);
    document.dispatchEvent(new Event("visibilitychange"));
    await kept.followKeptLists([]);
    expect(api.fetchWholePlaylist).toHaveBeenCalledTimes(2);
  });
});
