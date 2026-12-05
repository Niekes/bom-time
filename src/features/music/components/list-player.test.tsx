// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { ListPlayer, SkipUnplayable } from "@/features/music/components/list-player";
import type { PlaybackList } from "@/features/music/types/playlist";
import type { Video } from "@/features/music/types/video";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const { push, replace, player } = vi.hoisted(() => ({
  push: vi.fn<(url: string) => void>(),
  replace: vi.fn<(url: string) => void>(),
  player: { onSkip: undefined as ((step: 1 | -1) => boolean) | undefined },
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace }) }));
vi.mock("@/features/music/components/music-player", () => ({
  MusicPlayer: ({ onSkip }: { onSkip?: (step: 1 | -1) => boolean }) => {
    player.onSkip = onSkip;
    return null;
  },
}));

const video = (videoId: string) => ({ videoId, title: videoId }) as Video;
const list = (id: string, shuffles: boolean): PlaybackList => ({
  id,
  title: null,
  shuffles,
  videos: ["a", "b", "c", "d"].map((videoId) => ({ videoId, title: videoId, lengthSeconds: 60 })),
});
const play = (current: string, from: PlaybackList) =>
  render(<ListPlayer video={video(current)} segments={[]} list={from} />, { wrapper: IntlWrapper });
const skip = (step: 1 | -1) => player.onSkip?.(step);

beforeEach(() => {
  // Shuffle from "a" over a, b, c, d then plays a, c, d, b
  vi.spyOn(Math, "random").mockReturnValue(0);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  push.mockClear();
  replace.mockClear();
});

describe("ListPlayer", () => {
  it("plays Watch Later on in its order, without Shuffle, and stops after the last video", () => {
    play("a", list("WL", false));

    expect(screen.queryByRole("checkbox", { name: "Zufällige Reihenfolge" })).toBeNull();
    expect(skip(1)).toBe(true);
    expect(push).toHaveBeenLastCalledWith("/music/watch/b?list=WL");
    expect(skip(-1)).toBe(false);
    cleanup();

    play("d", list("WL", false));
    expect(skip(1)).toBe(false);
    expect(push).toHaveBeenCalledOnce();
  });

  it("shuffles a Playlist by default, and plays it in order once Shuffle is off", () => {
    play("a", list("PL-shuffle-off", true));
    const toggle = screen.getByRole<HTMLInputElement>("checkbox", {
      name: "Zufällige Reihenfolge",
    });

    expect(toggle.checked).toBe(true);
    skip(1);
    expect(push).toHaveBeenLastCalledWith("/music/watch/c?list=PL-shuffle-off");

    fireEvent.click(toggle);
    expect(toggle.checked).toBe(false);
    skip(1);
    expect(push).toHaveBeenLastCalledWith("/music/watch/b?list=PL-shuffle-off");
  });

  it("keeps the shuffled order from video to video, so previous goes back to the one played", () => {
    play("a", list("PL-kept", true));
    skip(1);
    expect(push).toHaveBeenLastCalledWith("/music/watch/c?list=PL-kept");
    cleanup();

    play("c", list("PL-kept", true));
    skip(-1);
    expect(push).toHaveBeenLastCalledWith("/music/watch/a?list=PL-kept");
    skip(1);
    expect(push).toHaveBeenLastCalledWith("/music/watch/d?list=PL-kept");
  });
});

describe("SkipUnplayable", () => {
  it("goes on once to the next video in place of one that cannot play, and stops after the last", () => {
    const { rerender } = render(<SkipUnplayable videoId="b" list={list("WL", false)} />);
    expect(replace).toHaveBeenCalledWith("/music/watch/c?list=WL");
    rerender(<SkipUnplayable videoId="b" list={list("WL", false)} />);
    expect(replace).toHaveBeenCalledOnce();
    cleanup();

    render(<SkipUnplayable videoId="d" list={list("WL", false)} />);
    expect(replace).toHaveBeenCalledOnce();
  });
});
