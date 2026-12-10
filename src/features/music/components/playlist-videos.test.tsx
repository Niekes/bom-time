// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

const { restartList } = vi.hoisted(() => ({ restartList: vi.fn<(listId: string) => void>() }));
vi.mock("@/features/music/hooks/use-play-queue", () => ({ restartList }));
// What is Playing, as usePlayingVideo tells every list
const { now } = vi.hoisted(() => ({
  now: { videoId: null as string | null, sounding: false },
}));
vi.mock("@/features/music/hooks/use-playing-video", () => ({ usePlayingVideo: () => now }));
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

const videos = [
  { videoId: "a", title: "Uma", author: "Amália Rodrigues", lengthSeconds: 60 },
  { videoId: "b", title: "Duas", author: "Mariza", lengthSeconds: 61 },
  { videoId: "c", title: "Três", author: "Carminho", lengthSeconds: 62 },
];

const titles = () =>
  screen
    .getAllByRole("listitem")
    .map((item) => item.querySelector("[data-slot='track-list-item-title']")?.textContent);

const show = (props: Omit<ComponentProps<typeof PlaylistVideos>, "videos">) =>
  render(<PlaylistVideos videos={videos} {...props} />, { wrapper: IntlWrapper });

// The animated icon over the thumbnail, moving or still
const marker = (row: HTMLElement) =>
  row.querySelector("[data-moving]")?.getAttribute("data-moving");

afterEach(() => {
  restartList.mockClear();
  drawn.mockClear();
  Object.assign(now, { videoId: null, sounding: false });
});

describe("PlaylistVideos", () => {
  it("lists the videos in the order they play, the Playing one current with a moving icon", () => {
    Object.assign(now, { videoId: "a", sounding: true });
    show({ listId: "PL1", order: ["c", "a", "b"] });

    expect(titles()).toEqual(["Três", "Uma", "Duas"]);
    const current = screen.getByRole("listitem", { current: true });
    expect(current.textContent).toContain("Uma");
    expect(marker(current)).toBe("true");
    expect(screen.getAllByRole("listitem").filter((row) => marker(row))).toHaveLength(1);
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
    show({ listId: "PL1", order: ["c", "a", "b"] });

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
    show({ listId: "PL1", order: ["b", "x", "a"] });

    expect(titles()).toEqual(["Duas", "Uma"]);
  });

  it("lists the videos in the list's own order without a play order, a pick starting it anew", () => {
    show({ listId: "PL1" });

    expect(titles()).toEqual(["Uma", "Duas", "Três"]);
    fireEvent.click(screen.getAllByRole("link")[1] as HTMLElement);
    expect(restartList).toHaveBeenCalledWith("PL1");
  });
});

describe("PlaylistVideos: the Playing video", () => {
  it("keeps the icon still while the Playing video is paused", () => {
    Object.assign(now, { videoId: "b", sounding: false });
    show({ listId: "PL1" });

    expect(marker(screen.getByRole("listitem", { current: true }))).toBe("false");
  });

  it("marks no video while nothing is Playing", () => {
    show({ listId: "PL1" });

    expect(screen.queryByRole("listitem", { current: true })).toBeNull();
    expect(document.querySelector("[data-moving]")).toBeNull();
  });
});

describe("PlaylistVideos for the Library's lists", () => {
  it("shows a row's own line under the title and its button beside the link", () => {
    show({
      detail: (video) => `${video.author} · gestern`,
      action: (video) => <button type="button">{`weg ${video.title}`}</button>,
    });

    const [first] = screen.getAllByRole("listitem");
    expect(first?.textContent).toBe("UmaAmália Rodrigues · gestern1:00weg Uma");
    expect(screen.getByRole("button", { name: "weg Uma" }).closest("a")).toBeNull();
  });

  it("plays each video alone without a list", () => {
    show({});

    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/music/watch/a",
      "/music/watch/b",
      "/music/watch/c",
    ]);
    fireEvent.click(links[0] as HTMLElement);
    expect(restartList).not.toHaveBeenCalled();
  });
});

describe("PlaylistVideos while sound plays", () => {
  it("draws its rows again only when what they show changes, not on every tick of the player", () => {
    const order = ["c", "a", "b"];
    const view = show({ listId: "PL1", order });
    expect(drawn).toHaveBeenCalledTimes(3);

    // The player re-renders its parent several times a second while sound plays
    view.rerender(<PlaylistVideos videos={videos} listId="PL1" order={order} />);
    expect(drawn).toHaveBeenCalledTimes(3);

    view.rerender(<PlaylistVideos videos={videos} listId="PL1" order={["a", "b", "c"]} />);
    expect(drawn).toHaveBeenCalledTimes(6);
  });
});
