// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { PlaylistPanel } from "@/features/music/components/playlist-panel";
import { setShuffled } from "@/features/music/hooks/use-play-queue";
import type { Playlist } from "@/features/music/types/playlist";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const { push } = vi.hoisted(() => ({ push: vi.fn<(url: string) => void>() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/features/music/components/save-playlist-button", () => ({
  SavePlaylistButton: ({ playlist }: { playlist: { title: string } }) => (
    <div data-testid="save">{playlist.title}</div>
  ),
}));

const ID = "PLOHoVaTp8R7dfrJW5pumS0iD_dhlXKv17";
const playlist = (videoIds: string[]): Playlist => ({
  playlistId: ID,
  title: "KPop 2026",
  author: "Top Charts",
  videoCount: 900,
  videos: videoIds.map((videoId) => ({ videoId, title: `Song ${videoId}`, lengthSeconds: 194 })),
});
const show = (videoIds: string[], cappedAt: number | null = null) =>
  render(<PlaylistPanel playlist={playlist(videoIds)} cappedAt={cappedAt} />, {
    wrapper: IntlWrapper,
  });

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  push.mockClear();
});

describe("PlaylistPanel", () => {
  it("shows the owner, size, a save button and the videos, each starting the playlist there", () => {
    show(["aaaaaaaaaaa", "bbbbbbbbbbb"], 500);

    expect(screen.getByText("Top Charts · 900 Videos")).toBeTruthy();
    expect(screen.getByText("Abgespielt werden nur die ersten 500 Videos.")).toBeTruthy();
    expect(screen.getByTestId("save").textContent).toBe("KPop 2026");
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      `/music/watch/aaaaaaaaaaa?list=${ID}`,
      `/music/watch/bbbbbbbbbbb?list=${ID}`,
    ]);
    fireEvent.click(screen.getAllByRole("link")[1] as HTMLElement);
  });

  it("plays a random video first, as Shuffle is on", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    show(["aaaaaaaaaaa", "bbbbbbbbbbb", "ccccccccccc"]);

    fireEvent.click(screen.getByRole("button", { name: "Abspielen" }));

    expect(push).toHaveBeenCalledWith(`/music/watch/ccccccccccc?list=${ID}`);
  });

  it("plays the first video once the user turned Shuffle off", () => {
    setShuffled(ID, false);
    show(["aaaaaaaaaaa", "bbbbbbbbbbb"]);

    fireEvent.click(screen.getByRole("button", { name: "Abspielen" }));

    expect(push).toHaveBeenCalledWith(`/music/watch/aaaaaaaaaaa?list=${ID}`);
    setShuffled(ID, true);
  });

  it("plays nothing from a playlist without videos that play", () => {
    show([]);

    fireEvent.click(screen.getByRole("button", { name: "Abspielen" }));

    expect(push).not.toHaveBeenCalled();
    expect(screen.getByText(/keine Videos, die sich abspielen lassen/)).toBeTruthy();
  });
});
