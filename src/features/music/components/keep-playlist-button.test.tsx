// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import type { LocalCopies } from "@/features/music/hooks/use-local-copies";
import { IntlWrapper } from "@/features/music/utils/test-intl";
import { AppToast, stubDialog } from "@/features/music/utils/test-overlays";

stubDialog();

const local = vi.hoisted(() => ({
  state: { copies: [], running: new Set(), problems: new Map() } as LocalCopies,
  whenKept: vi.fn<(metas: unknown[]) => Promise<boolean>>(() => Promise.resolve(true)),
}));
vi.mock("@/features/music/hooks/use-local-copies", async (original) => ({
  // The real checks, so a test can take the browser's file support away
  ...(await original<typeof import("@/features/music/hooks/use-local-copies")>()),
  useLocalCopies: () => local.state,
  whenKept: local.whenKept,
}));

const lists = vi.hoisted(() => ({
  kept: false as boolean | null,
  keepList: vi.fn<(id: string, metas: unknown[]) => Promise<void>>(() => Promise.resolve()),
  adoptList: vi.fn<(id: string, metas: unknown[]) => Promise<void>>(() => Promise.resolve()),
  stopKeeping: vi.fn<(id: string) => Promise<void>>(() => Promise.resolve()),
}));
vi.mock("@/features/music/hooks/kept-lists", () => ({
  useIsKept: () => lists.kept,
  keepList: lists.keepList,
  adoptList: lists.adoptList,
  stopKeeping: lists.stopKeeping,
}));

const { KeepPlaylistButton } = await import("@/features/music/components/keep-playlist-button");

const VIDEOS = [
  { videoId: "dQw4w9WgXcQ", title: "One", lengthSeconds: 212, author: "Rick Astley" },
  { videoId: "oHg5SJYRHA0", title: "Two", lengthSeconds: 200, author: "Rick Astley" },
];
const kept = (videoId: string) => ({
  videoId,
  kind: "audio" as const,
  title: "",
  author: "",
  lengthSeconds: 1,
  stored: 5,
  size: 5,
});
// The status pill: the count while copying, or that all is on the phone
const badge = () => {
  const found = document.querySelector(".k-badge");
  if (!found) throw new Error("no badge");
  return found;
};
const show = (videos = VIDEOS) =>
  render(
    <>
      <KeepPlaylistButton listId="PL1" videos={videos} />
      <AppToast />
    </>,
    { wrapper: IntlWrapper },
  );

beforeEach(() => {
  vi.stubGlobal(
    "FileSystemFileHandle",
    class {
      createWritable() {}
    },
  );
  local.state = { copies: [], running: new Set(), problems: new Map() };
  lists.kept = false;
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("KeepPlaylistButton", () => {
  it("says when a copy stopped short; the note below says why", async () => {
    local.whenKept.mockResolvedValueOnce(false);
    show();

    fireEvent.click(screen.getByRole("button", { name: "Alle aufs Gerät" }));

    await waitFor(() => {
      expect(local.whenKept).toHaveBeenCalledOnce();
    });
    expect(screen.getByRole("status").textContent).toBe(
      "Das hat nicht geklappt. Bitte versuche es noch einmal.",
    );
  });

  it("keeps every video's sound, each video once, and says so once all are there", async () => {
    show([...VIDEOS, VIDEOS[0] as (typeof VIDEOS)[0]]);

    fireEvent.click(screen.getByRole("button", { name: "Alle aufs Gerät" }));

    expect(lists.keepList).toHaveBeenCalledWith("PL1", [
      { ...VIDEOS[0], kind: "audio" },
      { ...VIDEOS[1], kind: "audio" },
    ]);
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe("Alles ist auf dem Gerät");
    });
  });

  it("counts the videos a Kept List has on a badge while it runs, and badges it once all are there", () => {
    local.state = {
      copies: [kept("dQw4w9WgXcQ")],
      running: new Set(["oHg5SJYRHA0-audio"]),
      problems: new Map(),
    };
    lists.kept = true;
    const { rerender } = show();
    expect(screen.getByText("1 von 2").closest(".k-badge")).toBe(badge());
    // Screen readers hear what the count is of
    expect(screen.getByText("Wird aufs Gerät geladen … 1 von 2").closest(".k-badge")).toBe(badge());
    expect(screen.queryByRole("button", { name: "Alle aufs Gerät" })).toBeNull();

    local.state = { ...local.state, copies: [kept("dQw4w9WgXcQ"), kept("oHg5SJYRHA0")] };
    rerender(<KeepPlaylistButton listId="PL1" videos={VIDEOS} />);
    expect(badge().textContent).toBe("Auf dem Gerät");
  });
});

describe("KeepPlaylistButton: a list that only shares videos with a Kept List", () => {
  it("offers keeping it, and says nothing of the copies the other list is making", () => {
    local.state = {
      copies: [],
      running: new Set(["oHg5SJYRHA0-audio"]),
      problems: new Map([
        ["dQw4w9WgXcQ-audio", "unavailable"],
        ["oHg5SJYRHA0-audio", "no-space"],
      ]),
    };
    const { rerender } = show();
    const offered = () => {
      const button = screen.getByRole<HTMLButtonElement>("button", { name: "Alle aufs Gerät" });
      expect(button.disabled).toBe(false);
      expect(screen.queryByRole("alert")).toBeNull();
      expect(screen.queryByText(/nicht verfügbar/)).toBeNull();
    };
    offered();

    // Nor while the phone cannot yet tell whether it keeps the list
    lists.kept = null;
    rerender(<KeepPlaylistButton listId="PL1" videos={VIDEOS} />);
    offered();
  });

  it("is taken up once all its videos are on the phone but those another list found unavailable", () => {
    local.state = {
      copies: [kept("dQw4w9WgXcQ")],
      running: new Set(),
      problems: new Map([["oHg5SJYRHA0-audio", "unavailable"]]),
    };
    show();

    expect(lists.adoptList).toHaveBeenCalledOnce();
  });
});

describe("KeepPlaylistButton: a Kept List", () => {
  it("makes a list already wholly on the phone a Kept List", () => {
    local.state = {
      copies: [kept("dQw4w9WgXcQ"), kept("oHg5SJYRHA0")],
      running: new Set(),
      problems: new Map(),
    };
    show();

    expect(lists.adoptList).toHaveBeenCalledWith("PL1", [
      { ...VIDEOS[0], kind: "audio" },
      { ...VIDEOS[1], kind: "audio" },
    ]);
  });

  it("waits to take a list up until it can tell whether this phone keeps it", () => {
    local.state = {
      copies: [kept("dQw4w9WgXcQ"), kept("oHg5SJYRHA0")],
      running: new Set(),
      problems: new Map(),
    };
    lists.kept = null;
    show();

    expect(lists.adoptList).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Nicht mehr aufs Gerät" })).toBeNull();
  });

  it("offers keeping again a list this phone stopped, though another Kept List holds all its videos", () => {
    local.state = {
      copies: [kept("dQw4w9WgXcQ"), kept("oHg5SJYRHA0")],
      running: new Set(),
      problems: new Map(),
    };
    show();

    fireEvent.click(screen.getByRole("button", { name: "Alle aufs Gerät" }));

    expect(lists.keepList).toHaveBeenCalledWith("PL1", [
      { ...VIDEOS[0], kind: "audio" },
      { ...VIDEOS[1], kind: "audio" },
    ]);
  });

  it("stops keeping a Kept List after asking", async () => {
    lists.kept = true;
    show();

    fireEvent.click(screen.getByRole("button", { name: "Nicht mehr aufs Gerät" }));
    fireEvent.click(await screen.findByRole("button", { name: "Löschen" }));

    expect(lists.stopKeeping).toHaveBeenCalledWith("PL1");
    expect(lists.adoptList).not.toHaveBeenCalled();
  });
});

describe("KeepPlaylistButton: done and stopped", () => {
  it("counts a video kept with its picture, and one the server cannot build, as done", () => {
    local.state = {
      copies: [{ ...kept("dQw4w9WgXcQ"), kind: "video" }],
      running: new Set(),
      problems: new Map([["oHg5SJYRHA0-audio", "unavailable"]]),
    };
    lists.kept = true;
    show();

    expect(badge().textContent).toBe("Auf dem Gerät");
    expect(screen.getByText("1 Video ist nicht verfügbar und bleibt weg.")).toBeTruthy();
  });

  it("says when a transfer failed, once nothing runs", () => {
    local.state = {
      copies: [],
      running: new Set(),
      problems: new Map([["dQw4w9WgXcQ-audio", "failed"]]),
    };
    lists.kept = true;
    show();

    expect(screen.getByRole("alert").textContent).toBe(
      "Das Laden aufs Gerät hat nicht geklappt. Tippe noch einmal.",
    );
  });
});

describe("KeepPlaylistButton: a full phone", () => {
  it("says when the phone is full", () => {
    local.state = {
      copies: [],
      running: new Set(),
      problems: new Map([["dQw4w9WgXcQ-audio", "no-space"]]),
    };
    lists.kept = true;
    show();

    expect(screen.getByRole("alert").textContent).toBe("Auf dem Gerät ist nicht genug Platz.");
  });
});

describe("KeepPlaylistButton: nothing to show", () => {
  it("shows nothing where the browser cannot keep files, before the copies are read, or for no videos", () => {
    show([]);
    local.state = { ...local.state, copies: null };
    show();
    vi.stubGlobal("FileSystemFileHandle", undefined);
    local.state = { ...local.state, copies: [] };
    show();

    expect(screen.queryByRole("button")).toBeNull();
  });

  it("renders nothing on the server, which keeps no files", () => {
    expect(
      renderToString(
        <IntlWrapper>
          <KeepPlaylistButton listId="PL1" videos={VIDEOS} />
        </IntlWrapper>,
      ),
    ).toBe("");
  });
});
