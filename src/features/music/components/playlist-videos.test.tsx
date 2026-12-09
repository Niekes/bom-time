// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

const { restartList } = vi.hoisted(() => ({ restartList: vi.fn<(listId: string) => void>() }));
vi.mock("@/features/music/hooks/use-play-queue", () => ({ restartList }));
// Counts the thumbnails drawn, to see whether the rows render again
const { drawn } = vi.hoisted(() => ({ drawn: vi.fn<() => void>() }));
vi.mock("next/image", () => ({
  default: () => {
    drawn();
    return null;
  },
}));

const { PlaylistVideos } = await import("@/features/music/components/playlist-videos");
import { IntlWrapper } from "@/features/music/utils/test-intl";

const list = {
  id: "PL1",
  title: "Fado",
  shuffles: true,
  videos: [
    { videoId: "a", title: "Uma", author: "Amália Rodrigues", lengthSeconds: 60 },
    { videoId: "b", title: "Duas", author: "Mariza", lengthSeconds: 61 },
    { videoId: "c", title: "Três", author: "Carminho", lengthSeconds: 62 },
  ],
};

const titles = () =>
  screen
    .getAllByRole("listitem")
    .map((item) => item.querySelector("[data-slot='track-list-item-title']")?.textContent);

const show = (props: Omit<ComponentProps<typeof PlaylistVideos>, "list">) =>
  render(<PlaylistVideos list={list} {...props} />, { wrapper: IntlWrapper });

afterEach(() => {
  restartList.mockClear();
  drawn.mockClear();
});

describe("PlaylistVideos", () => {
  it("lists the videos in the order they play, the Playing one current", () => {
    show({ order: ["c", "a", "b"], current: "a", playing: true });

    expect(titles()).toEqual(["Três", "Uma", "Duas"]);
    const current = screen.getByRole("listitem", { current: true });
    expect(current.textContent).toContain("Uma");
    // The equaliser over its thumbnail, moving while it plays
    expect(
      current.querySelector("[data-slot='track-list-item-index'] .animate-pulse"),
    ).toBeTruthy();
  });

  it("keeps the equaliser still while the Playing video is paused", () => {
    show({ current: "b", playing: false });

    const current = screen.getByRole("listitem", { current: true });
    expect(current.querySelector("[data-slot='track-list-item-index'] svg")).toBeTruthy();
    expect(current.querySelector(".animate-pulse")).toBeNull();
  });

  it("shows each video's channel under its title, its length beside them", () => {
    show({});

    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "UmaAmália Rodrigues1:00",
      "DuasMariza1:01",
      "TrêsCarminho1:02",
    ]);
  });

  it("links each video to play it from the list, keeping the play order", () => {
    show({ order: ["c", "a", "b"] });

    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/music/watch/c?list=PL1",
      "/music/watch/a?list=PL1",
      "/music/watch/b?list=PL1",
    ]);
    fireEvent.click(links[2] as HTMLElement);
    expect(restartList).not.toHaveBeenCalled();
  });

  it("leaves out a video of the order that is gone from the list", () => {
    show({ order: ["b", "x", "a"] });

    expect(titles()).toEqual(["Duas", "Uma"]);
  });

  it("lists the videos in the list's own order without a play order, a pick starting it anew", () => {
    show({});

    expect(titles()).toEqual(["Uma", "Duas", "Três"]);
    fireEvent.click(screen.getAllByRole("link")[1] as HTMLElement);
    expect(restartList).toHaveBeenCalledWith("PL1");
  });
});

describe("PlaylistVideos while sound plays", () => {
  it("draws its rows again only when what they show changes, not on every tick of the player", () => {
    const order = ["c", "a", "b"];
    const view = show({ order, current: "a", playing: true });
    expect(drawn).toHaveBeenCalledTimes(3);

    // The player re-renders its parent several times a second while sound plays
    view.rerender(<PlaylistVideos list={list} order={order} current="a" playing />);
    expect(drawn).toHaveBeenCalledTimes(3);

    view.rerender(<PlaylistVideos list={list} order={order} current="b" playing />);
    expect(drawn).toHaveBeenCalledTimes(6);
  });
});
