import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vite-plus/test";

import {
  allFit,
  completeLocalCopies,
  deleteAllLocalCopies,
  deleteLocalCopy,
  listLocalCopies,
  localPlaying,
  planLocalCopies,
  playableCopy,
  transfer,
} from "@/features/music/api/local-copy-store";
import type { WritePiece } from "@/features/music/api/local-copy-worker";
import { LOCAL_LIST } from "@/features/music/utils/offline";

// The worker's global scope, before the worker module registers its handler on it
const worker = vi.hoisted(() => {
  const scope: { onmessage?: (event: { data: unknown; ports: MessagePort[] }) => void } = {};
  Object.assign(globalThis, { self: scope });
  return scope;
});
await import("@/features/music/api/local-copy-worker");
// A Web Worker that runs the worker module in this thread
// `crash` makes it fail as a worker that never loaded; `started` counts the workers
let crash = false;
const started = vi.fn<() => void>();
vi.stubGlobal(
  "Worker",
  class extends EventTarget {
    constructor() {
      super();
      started();
    }
    postMessage(data: WritePiece, ports: MessagePort[]) {
      if (crash) this.dispatchEvent(new Event("error"));
      else worker.onmessage?.({ data, ports });
    }
  },
);

// An in-memory origin private file system: one folder of files. Records are written through
// createWritable, the copies through the worker's sync access; `locked` files refuse both
const files = new Map<string, Blob>();
const locked = new Set<string>();
const refuse = () => Promise.reject(new DOMException("locked", "NoModificationAllowedError"));
// Reads of a file being written fail too, but only while the test says so
let lockedReads = false;
const fileHandle = (name: string) => ({
  getFile: () =>
    lockedReads && locked.has(name)
      ? refuse()
      : Promise.resolve(new File([files.get(name) ?? new Blob()], name)),
  createWritable: () => {
    let content = new Blob();
    return Promise.resolve({
      write: (text: string) => {
        content = new Blob([text]);
        return Promise.resolve();
      },
      close: () => {
        files.set(name, content);
        return Promise.resolve();
      },
    });
  },
  createSyncAccessHandle: () => {
    if (locked.has(name)) return refuse();
    let content = files.get(name) ?? new Blob();
    return Promise.resolve({
      truncate: (size: number) => {
        content = content.slice(0, size);
      },
      write: (bytes: Uint8Array<ArrayBuffer>, { at }: { at: number }) => {
        content = new Blob([content.slice(0, at), bytes]);
        return bytes.length;
      },
      flush: () => {
        files.set(name, content);
      },
      close: () => {},
    });
  },
});
const dir = {
  getFileHandle: (name: string, { create = false } = {}) => {
    if (!files.has(name) && !create) return Promise.reject(new DOMException("", "NotFoundError"));
    if (!files.has(name)) files.set(name, new Blob());
    return Promise.resolve(fileHandle(name));
  },
  removeEntry: (name: string) =>
    files.delete(name) ? Promise.resolve() : Promise.reject(new DOMException("", "NotFoundError")),
  // A plain iterator: for await takes it as well
  keys: () => files.keys(),
};
// The storage's root, which holds the Local Copies' folder: removing it removes every file in it
const removeFromRoot = vi.fn<(name: string, options?: { recursive?: boolean }) => Promise<void>>(
  () => {
    files.clear();
    return Promise.resolve();
  },
);
const estimate = vi.fn<() => Promise<StorageEstimate>>();
const persist = vi.fn<() => Promise<boolean>>(() => Promise.resolve(true));
const network = { onLine: true };
const navigatorStub = {
  get onLine() {
    return network.onLine;
  },
  storage: {
    getDirectory: () =>
      Promise.resolve({
        getDirectoryHandle: () => Promise.resolve(dir),
        removeEntry: removeFromRoot,
      }),
    estimate,
    persist,
  },
};
vi.stubGlobal("navigator", navigatorStub);
const fetchMock = vi.fn<typeof fetch>();
// What Playing says about the video, asked once per copy for what Offline needs
const SEGMENT = { id: "s1", category: "sponsor", start: 1, end: 2 };
const playingMock = vi.fn<typeof fetch>(() =>
  Promise.resolve(
    Response.json({ ok: true, video: { authorId: "UCrick" }, segments: [SEGMENT], list: null }),
  ),
);
const fetchStub = (input: string, init?: RequestInit) =>
  input.startsWith("/api/music/playing") ? playingMock(input, init) : fetchMock(input, init);
vi.stubGlobal("fetch", fetchStub);

const META = {
  videoId: "dQw4w9WgXcQ",
  kind: "audio" as const,
  title: "Song",
  author: "Rick",
  lengthSeconds: 212,
};
// The sound stream the server names for the video, on the app's stream route (ADR 0027)
const SOURCE = "/api/music/download/dQw4w9WgXcQ";
const STREAM = "/api/music/stream/googlevideo/rr1---sn-a.googlevideo.com/videoplayback?itag=140";
const sound = (size: number) => Promise.resolve(Response.json({ audio: { size, url: STREAM } }));

// The stream route's answer to a Range request on a stream of `total` bytes
const part = (body: string, from: number, total: number) =>
  Promise.resolve(
    new Response(body, {
      status: 206,
      headers: {
        "content-range": `bytes ${String(from)}-${String(from + body.length - 1)}/${String(total)}`,
      },
    }),
  );
const run = (signal = new AbortController().signal) => {
  const progress = vi.fn<(stored: number, size: number | null) => void>();
  return { progress, result: transfer(META, progress, signal) };
};
const text = (name: string) => files.get(name)?.text();

beforeEach(() => {
  estimate.mockResolvedValue({ quota: 1e9, usage: 0 });
});

afterEach(() => {
  files.clear();
  locked.clear();
  lockedReads = false;
  crash = false;
  network.onLine = true;
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe("transfer", () => {
  it("copies the sound stream the server names in chunks and lists it as finished", async () => {
    fetchMock.mockReturnValueOnce(sound(3)).mockReturnValueOnce(part("abc", 0, 3));

    const { progress, result } = run();

    expect(await result).toBe("done");
    expect(await text("dQw4w9WgXcQ-audio.data")).toBe("abc");
    expect(progress).toHaveBeenLastCalledWith(3, 3);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(SOURCE);
    expect(fetchMock.mock.calls[1]?.[0]).toBe(STREAM);
    expect(fetchMock.mock.calls[1]?.[1]?.headers).toEqual({ range: "bytes=0-7999999" });
    expect(persist).toHaveBeenCalled();
    expect(await listLocalCopies()).toEqual([
      { ...META, authorId: "UCrick", segments: [SEGMENT], stored: 3, size: 3 },
    ]);
  });

  it("goes on where it stopped while the stream's size is the same", async () => {
    fetchMock
      .mockReturnValueOnce(sound(4))
      .mockReturnValueOnce(part("ab", 0, 4))
      .mockRejectedValueOnce(new TypeError("offline"));
    await expect(run().result).rejects.toThrow("offline");

    fetchMock.mockReturnValueOnce(sound(4)).mockReturnValueOnce(part("cd", 2, 4));
    expect(await run().result).toBe("done");

    expect(await text("dQw4w9WgXcQ-audio.data")).toBe("abcd");
    expect(fetchMock.mock.lastCall?.[1]?.headers).toEqual({ range: "bytes=2-8000001" });
  });

  it("starts over when the stream's size changed", async () => {
    fetchMock
      .mockReturnValueOnce(sound(4))
      .mockReturnValueOnce(part("ab", 0, 4))
      .mockRejectedValueOnce(new TypeError("offline"));
    await expect(run().result).rejects.toThrow("offline");

    fetchMock.mockReturnValueOnce(sound(3)).mockRejectedValueOnce(new TypeError("offline"));
    await expect(run().result).rejects.toThrow("offline");
    expect(await text("dQw4w9WgXcQ-audio.data")).toBe("");

    fetchMock.mockReturnValueOnce(sound(3)).mockReturnValueOnce(part("xyz", 0, 3));
    expect(await run().result).toBe("done");
    expect(await text("dQw4w9WgXcQ-audio.data")).toBe("xyz");
  });
});

// A picture copy kept before ADR 0027, finished or not: nothing copies one any more
const picture = (body: string, total: number) => {
  files.set(
    "dQw4w9WgXcQ-video.json",
    new Blob([JSON.stringify({ ...META, kind: "video", size: total })]),
  );
  files.set("dQw4w9WgXcQ-video.data", new Blob([body]));
};

describe("transfer, without a sound stream", () => {
  it("ends as unavailable when the server names none", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ audio: null }));

    expect(await run().result).toBe("unavailable");
  });

  it("ends as unavailable for an unfinished picture copy, without asking the server", async () => {
    picture("v", 2);

    const result = transfer({ ...META, kind: "video" }, () => {}, new AbortController().signal);

    expect(await result).toBe("unavailable");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails on any other answer, and on a piece without bytes", async () => {
    fetchMock.mockReturnValueOnce(sound(3)).mockResolvedValueOnce(new Response("abc"));
    expect(await run().result).toBe("failed");

    fetchMock
      .mockReturnValueOnce(sound(3))
      .mockResolvedValueOnce(new Response("", { status: 206 }));
    expect(await run().result).toBe("failed");
  });
});

describe("transfer, when a piece stalls", () => {
  it("gives up on it after a minute, to be tried again later", async () => {
    vi.useFakeTimers();
    // Node's own timer for it ignores the fake clock; this one follows it
    vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
      const controller = new AbortController();
      setTimeout(() => {
        controller.abort(new DOMException("stalled", "TimeoutError"));
      }, ms);
      return controller.signal;
    });
    onTestFinished(() => {
      vi.restoreAllMocks();
    });
    fetchMock.mockReturnValueOnce(sound(3)).mockImplementationOnce(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(init.signal?.reason as Error);
          });
        }),
    );

    const caught = run().result.catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(60_000);

    expect(await caught).toMatchObject({ name: "TimeoutError" });
  });
});

describe("transfer, with little room", () => {
  it("refuses a stream that does not fit on the phone", async () => {
    estimate.mockResolvedValueOnce({ quota: 10, usage: 8 });
    fetchMock.mockReturnValueOnce(sound(3));

    expect(await run().result).toBe("no-space");
    expect(await text("dQw4w9WgXcQ-audio.data")).toBe("");
  });

  it("takes a missing estimate as no room", async () => {
    estimate.mockResolvedValueOnce({});
    fetchMock.mockReturnValueOnce(sound(3));

    expect(await run().result).toBe("no-space");
  });
});

const keep = async (body: string, total: number, meta = META) => {
  fetchMock.mockReturnValueOnce(sound(total)).mockReturnValueOnce(part(body, 0, total));
  await transfer(meta, () => {}, new AbortController().signal).catch(() => {});
};
describe("allFit", () => {
  it("tells from the videos' lengths, at 18 KB a second, without asking the server", async () => {
    // Two videos of 250 s need 9 MB
    const list = [
      { ...META, lengthSeconds: 250 },
      { ...META, videoId: "oHg5SJYRHA0", lengthSeconds: 250 },
    ];

    estimate.mockResolvedValue({ quota: 10_000_000, usage: 1_000_000 });
    expect(await allFit(list)).toBe(true);
    estimate.mockResolvedValue({ quota: 10_000_000, usage: 1_000_001 });
    expect(await allFit(list)).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("playableCopy", () => {
  it("plays the picture copy, and in Audio-only mode the sound copy first", async () => {
    picture("v", 1);
    await keep("a", 1);

    expect((await playableCopy(META.videoId, false))?.type).toBe("video/mp4");
    expect(await (await playableCopy(META.videoId, true))?.file.text()).toBe("a");
  });

  it("plays the picture copy's sound when there is no sound copy", async () => {
    picture("v", 1);

    expect((await playableCopy(META.videoId, true))?.type).toBe("video/mp4");
  });

  it("plays the sound copy Offline when there is no picture copy, but streams the picture online", async () => {
    await keep("a", 1);

    expect(await playableCopy(META.videoId, false)).toBeNull();
    network.onLine = false;
    expect((await playableCopy(META.videoId, false))?.type).toBe("audio/mp4");
  });

  it("streams when the copy is unfinished or missing", async () => {
    await keep("a", 2);

    expect(await playableCopy(META.videoId, true)).toBeNull();
    expect(await playableCopy("other", false)).toBeNull();
  });
});

describe("deleteLocalCopy", () => {
  it("removes the copy and its record, even half a copy", async () => {
    fetchMock
      .mockReturnValueOnce(sound(4))
      .mockReturnValueOnce(part("ab", 0, 4))
      .mockRejectedValueOnce(new TypeError("offline"));
    await transfer(META, () => {}, new AbortController().signal).catch(() => {});

    await deleteLocalCopy(META);
    await deleteLocalCopy(META);

    expect(await listLocalCopies()).toEqual([]);
  });
});

describe("transfer, when the phone cannot write", () => {
  it("fails with the writer's error, and lists a locked copy as empty", async () => {
    fetchMock.mockReturnValueOnce(sound(3)).mockReturnValueOnce(part("abc", 0, 3));
    files.set("dQw4w9WgXcQ-audio.data", new Blob());
    locked.add("dQw4w9WgXcQ-audio.data");
    await expect(run().result).rejects.toThrow("NoModificationAllowedError: locked");

    lockedReads = true;
    expect(await listLocalCopies()).toEqual([
      { ...META, authorId: "UCrick", segments: [SEGMENT], stored: 0, size: 3 },
    ]);
  });
});

describe("transfer, when the writer fails", () => {
  it("fails instead of waiting forever, and starts a new writer next time", async () => {
    crash = true;
    fetchMock.mockReturnValueOnce(sound(3)).mockReturnValueOnce(part("abc", 0, 3));
    await expect(run().result).rejects.toThrow("The writer stopped");
    const before = started.mock.calls.length;

    crash = false;
    fetchMock.mockReturnValueOnce(sound(3)).mockReturnValueOnce(part("abc", 0, 3));
    expect(await run().result).toBe("done");
    expect(started.mock.calls.length).toBe(before + 1);
  });
});

describe("localPlaying", () => {
  it("plays a finished copy from what is kept with it, through the phone's copies by title", async () => {
    picture("v", 1);
    await keep("a", 1);
    await keep("a", 1, { ...META, videoId: "aaaaaaaaaaa", title: "Another" });
    await keep("a", 2, { ...META, videoId: "bbbbbbbbbbb", title: "Half" });

    const playing = await localPlaying(META.videoId, LOCAL_LIST);

    expect(playing).toMatchObject({
      ok: true,
      local: true,
      video: { videoId: META.videoId, title: "Song", author: "Rick", authorId: "UCrick" },
      segments: [SEGMENT],
      list: { id: LOCAL_LIST, shuffles: false },
    });
    expect(playing?.list?.videos.map((video) => video.videoId)).toEqual([
      "aaaaaaaaaaa",
      META.videoId,
    ]);
    expect((await localPlaying(META.videoId, "WL"))?.list).toBeNull();
    expect(await localPlaying("bbbbbbbbbbb", LOCAL_LIST)).toBeNull();
  });

  it("plays a copy kept while Playing was out of reach without channel or segments", async () => {
    playingMock.mockRejectedValueOnce(new TypeError("offline"));
    await keep("a", 1, { ...META, videoId: "ccccccccccc", title: "Old" });
    expect(await localPlaying("ccccccccccc", null)).toMatchObject({
      video: { authorId: "" },
      segments: [],
    });
  });
});

describe("deleteAllLocalCopies", () => {
  it("removes the whole folder at once, a copy no list shows too, and every thumbnail", async () => {
    files.set("a-audio.json", new Blob(["{}"]));
    files.set("a-audio.data", new Blob(["ab"]));
    // Left behind by a delete that failed: no entry, so no list shows it
    files.set("b-audio.data", new Blob(["hidden"]));
    const deleteCache = vi.fn<(name: string) => Promise<boolean>>(() => Promise.resolve(true));
    vi.stubGlobal("caches", { delete: deleteCache });
    onTestFinished(() => {
      vi.unstubAllGlobals();
      vi.stubGlobal("navigator", navigatorStub);
      vi.stubGlobal("fetch", fetchStub);
    });

    await deleteAllLocalCopies();

    expect(removeFromRoot).toHaveBeenCalledWith("local-copies", { recursive: true });
    expect(files.size).toBe(0);
    expect(deleteCache).toHaveBeenCalledWith("thumbnails");

    // Thumbnails are a nicety: a cache that refuses leaves the copies deleted all the same
    deleteCache.mockRejectedValueOnce(new Error("refused"));
    await expect(deleteAllLocalCopies()).resolves.toBeUndefined();
  });

  it("is done when there is no folder, and fails when the phone refuses to delete it", async () => {
    removeFromRoot.mockRejectedValueOnce(new DOMException("", "NotFoundError"));
    await expect(deleteAllLocalCopies()).resolves.toBeUndefined();

    removeFromRoot.mockRejectedValueOnce(new DOMException("", "NoModificationAllowedError"));
    await expect(deleteAllLocalCopies()).rejects.toThrow(DOMException);
  });
});

describe("thumbnails", () => {
  it("keeps a copy's thumbnails for Offline, and drops them with the video's last copy", async () => {
    const cache = {
      addAll: vi.fn<(urls: string[]) => Promise<void>>(() => Promise.resolve()),
      delete: vi.fn<(url: string) => Promise<boolean>>(() => Promise.resolve(true)),
    };
    vi.stubGlobal("caches", { open: () => Promise.resolve(cache) });
    const THUMBS = [
      "/api/music/stream/vi/dQw4w9WgXcQ/mqdefault.jpg",
      "/api/music/stream/vi/dQw4w9WgXcQ/hqdefault.jpg",
    ];
    picture("v", 1);
    await keep("a", 1);
    expect(cache.addAll).toHaveBeenCalledWith(THUMBS);

    await deleteLocalCopy({ ...META, kind: "video" });
    expect(cache.delete).not.toHaveBeenCalled();
    await deleteLocalCopy(META);
    expect(cache.delete.mock.calls.map(([url]) => url)).toEqual(THUMBS);
    vi.unstubAllGlobals();
    vi.stubGlobal("navigator", navigatorStub);
    vi.stubGlobal("fetch", fetchStub);
  });
});

describe("completeLocalCopies", () => {
  it("adds the channel and Skip Segments to a copy kept before, and leaves it while the server is away", async () => {
    files.set(
      "dQw4w9WgXcQ-audio.json",
      new Blob([JSON.stringify({ ...META, size: 1, etag: null })]),
    );
    playingMock.mockRejectedValueOnce(new TypeError("offline"));
    await completeLocalCopies();
    playingMock.mockResolvedValueOnce(Response.json({ ok: false, reason: "unavailable" }));
    await completeLocalCopies();
    expect(await listLocalCopies()).toEqual([{ ...META, stored: 0, size: 1 }]);

    await completeLocalCopies();
    expect(await listLocalCopies()).toEqual([
      { ...META, authorId: "UCrick", segments: [SEGMENT], stored: 0, size: 1 },
    ]);
  });
});

describe("planLocalCopies", () => {
  it("writes an empty entry for each copy without one, and leaves the others", async () => {
    const other = { ...META, videoId: "oHg5SJYRHA0" };
    files.set(
      "dQw4w9WgXcQ-audio.json",
      new Blob([JSON.stringify({ ...META, size: 5, etag: '"a"' })]),
    );

    await planLocalCopies([META, other]);

    expect(await listLocalCopies()).toEqual([
      { ...META, stored: 0, size: 5 },
      { ...other, stored: 0, size: null },
    ]);
  });
});

describe("an unreadable entry", () => {
  it("hides only itself from the list and from completing", async () => {
    files.set("broken-audio.json", new Blob(["{"]));
    files.set(
      "dQw4w9WgXcQ-audio.json",
      new Blob([JSON.stringify({ ...META, size: 1, etag: null })]),
    );

    expect(await listLocalCopies()).toEqual([{ ...META, stored: 0, size: 1 }]);
    await completeLocalCopies();
    expect(playingMock).toHaveBeenCalledOnce();
  });
});
