// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { PlaylistPanel } from "@/features/music/components/playlist-panel";
import { setShuffled } from "@/features/music/hooks/use-play-queue";
import type { Playlist } from "@/features/music/types/playlist";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const { play } = vi.hoisted(() => ({ play: vi.fn<(videoId: string, list: string) => void>() }));
vi.mock("@/features/music/hooks/use-playing", () => ({ usePlaying: () => ({ play }) }));
vi.mock("@/features/music/components/save-playlist-button", () => ({
  SavePlaylistButton: ({ playlist }: { playlist: { title: string } }) => (
    <div data-testid="save">{playlist.title}</div>
  ),
}));
// The channel each video is kept under on the phone, and the row of buttons it ends
vi.mock("@/features/music/components/list-actions", () => ({
  ListActions: ({ videos, children }: { videos: { author: string }[]; children: ReactNode }) => (
    <>
      <div data-testid="keep">{videos.map((video) => video.author).join(", ")}</div>
      <div data-testid="row">{children}</div>
    </>
  ),
}));

const ID = "PLOHoVaTp8R7dfrJW5pumS0iD_dhlXKv17";
const playlist = (videoIds: string[]): Playlist => ({
  playlistId: ID,
  title: "KPop 2026",
  author: "Top Charts",
  videoCount: 900,
  videos: videoIds.map((videoId) => ({
    videoId,
    title: `Song ${videoId}`,
    author: `Artist ${videoId}`,
    lengthSeconds: 194,
  })),
});
const show = (videoIds: string[], cappedAt: number | null = null) =>
  render(<PlaylistPanel playlist={playlist(videoIds)} cappedAt={cappedAt} />, {
    wrapper: IntlWrapper,
  });

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  play.mockClear();
});

describe("PlaylistPanel", () => {
  it("shows the owner, size, a save button and the videos, each starting the playlist there", () => {
    show(["aaaaaaaaaaa", "bbbbbbbbbbb"], 500);

    expect(screen.getByText("Top Charts · 900 Videos")).toBeTruthy();
    expect(screen.getByText("Abgespielt werden nur die ersten 500 Videos.")).toBeTruthy();
    // Play and Save in the row before the device button
    const row = within(screen.getByTestId("row"));
    expect(row.getByRole("button", { name: "Abspielen" })).toBeTruthy();
    expect(row.getByTestId("save").textContent).toBe("KPop 2026");
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      `/music/watch/aaaaaaaaaaa?list=${ID}`,
      `/music/watch/bbbbbbbbbbb?list=${ID}`,
    ]);
    fireEvent.click(screen.getAllByRole("link")[1] as HTMLElement);
  });

  it("keeps each video on the phone under its own channel, not the playlist's owner", () => {
    show(["aaaaaaaaaaa", "bbbbbbbbbbb"]);

    expect(screen.getByTestId("keep").textContent).toBe("Artist aaaaaaaaaaa, Artist bbbbbbbbbbb");
  });

  it("plays a random video first, as Shuffle is on, its button saying so", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    show(["aaaaaaaaaaa", "bbbbbbbbbbb", "ccccccccccc"]);

    const button = screen.getByRole("button", { name: "Abspielen" });
    expect(button.querySelector(".lucide-shuffle")).toBeTruthy();
    fireEvent.click(button);

    expect(play).toHaveBeenCalledWith("ccccccccccc", ID);
  });

  it("plays the first video once the user turned Shuffle off, with a plain play icon", () => {
    setShuffled(ID, false);
    show(["aaaaaaaaaaa", "bbbbbbbbbbb"]);

    const button = screen.getByRole("button", { name: "Abspielen" });
    expect(button.querySelector(".lucide-shuffle")).toBeNull();
    expect(button.querySelector(".lucide-play")).toBeTruthy();
    fireEvent.click(button);

    expect(play).toHaveBeenCalledWith("aaaaaaaaaaa", ID);
    setShuffled(ID, true);
  });

  it("plays nothing from a playlist without videos that play", () => {
    show([]);

    fireEvent.click(screen.getByRole("button", { name: "Abspielen" }));

    expect(play).not.toHaveBeenCalled();
    expect(screen.getByText(/keine Videos, die sich abspielen lassen/)).toBeTruthy();
  });
});
