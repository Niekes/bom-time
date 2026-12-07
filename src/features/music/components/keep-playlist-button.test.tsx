// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import type { LocalCopies } from "@/features/music/hooks/use-local-copies";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const local = vi.hoisted(() => ({
  state: { copies: [], running: new Set(), problems: new Map() } as LocalCopies,
  keepAllLocally: vi.fn<(metas: unknown[]) => Promise<void>>(() => Promise.resolve()),
}));
vi.mock("@/features/music/hooks/use-local-copies", async (original) => ({
  // The real check, so a test can take the browser's file support away
  useCanKeepLocally: (await original<typeof import("@/features/music/hooks/use-local-copies")>())
    .useCanKeepLocally,
  useLocalCopies: () => local.state,
  keepAllLocally: local.keepAllLocally,
}));

const { KeepPlaylistButton } = await import("@/features/music/components/keep-playlist-button");

const VIDEOS = [
  { videoId: "dQw4w9WgXcQ", title: "One", lengthSeconds: 212 },
  { videoId: "oHg5SJYRHA0", title: "Two", lengthSeconds: 200 },
];
const PLAYLIST = {
  playlistId: "OLAK5uy_abc",
  title: "Album",
  author: "Rick Astley",
  videoCount: 2,
  videos: VIDEOS,
};
const kept = (videoId: string) => ({
  videoId,
  kind: "audio" as const,
  title: "",
  author: "",
  lengthSeconds: 1,
  stored: 5,
  size: 5,
});
const show = (playlist = PLAYLIST) =>
  render(<KeepPlaylistButton playlist={playlist} />, { wrapper: IntlWrapper });

beforeEach(() => {
  vi.stubGlobal(
    "FileSystemFileHandle",
    class {
      createWritable() {}
    },
  );
  local.state = { copies: [], running: new Set(), problems: new Map() };
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("KeepPlaylistButton", () => {
  it("keeps every video's sound, named after the playlist's owner", () => {
    show();

    fireEvent.click(screen.getByRole("button", { name: "Playlist aufs Gerät" }));

    expect(local.keepAllLocally).toHaveBeenCalledWith([
      { ...VIDEOS[0], kind: "audio", author: "Rick Astley" },
      { ...VIDEOS[1], kind: "audio", author: "Rick Astley" },
    ]);
  });

  it("counts the videos kept while it runs, and says when all are there", () => {
    local.state = {
      copies: [kept("dQw4w9WgXcQ")],
      running: new Set(["oHg5SJYRHA0-audio"]),
      problems: new Map(),
    };
    const { rerender } = show();
    const button = screen.getByRole<HTMLButtonElement>("button");
    expect(button.textContent).toBe("Wird aufs Gerät geladen … 1 von 2");
    expect(button.disabled).toBe(true);

    local.state = { ...local.state, copies: [kept("dQw4w9WgXcQ"), kept("oHg5SJYRHA0")] };
    rerender(<KeepPlaylistButton playlist={PLAYLIST} />);
    expect(screen.getByText("Die Playlist ist auf dem Gerät")).toBeTruthy();
  });
});

describe("KeepPlaylistButton: edge cases", () => {
  it("says when the phone is full", () => {
    local.state = {
      copies: [],
      running: new Set(),
      problems: new Map([["dQw4w9WgXcQ-audio", "no-space"]]),
    };
    show();

    expect(screen.getByRole("alert").textContent).toBe("Auf dem Gerät ist nicht genug Platz.");
  });

  it("shows nothing where the browser cannot keep files, before the copies are read, or for no videos", () => {
    show({ ...PLAYLIST, videos: [] });
    local.state = { ...local.state, copies: null };
    show();
    vi.stubGlobal("FileSystemFileHandle", undefined);
    local.state = { ...local.state, copies: [] };
    show();

    expect(screen.queryByRole("button")).toBeNull();
  });
});
