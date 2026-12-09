// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { restartList, usePlayQueue } from "@/features/music/hooks/use-play-queue";
import type { PlaybackList } from "@/features/music/types/playlist";

const listOf = (id: string, shuffles = true): PlaybackList => ({
  id,
  title: "Fado",
  shuffles,
  videos: ["a", "b", "c", "d", "e", "f"].map((videoId) => ({
    videoId,
    title: videoId,
    author: "Mariza",
    lengthSeconds: 1,
  })),
});

describe("usePlayQueue", () => {
  it("shows the shuffled order from the playing video and keeps it while moving along it", () => {
    const list = listOf("keep");
    const { result, rerender } = renderHook(({ current }) => usePlayQueue(list, current), {
      initialProps: { current: "c" },
    });
    const order = result.current.order;
    expect(order[0]).toBe("c");
    expect(order.toSorted()).toEqual(["a", "b", "c", "d", "e", "f"]);

    // Picking a later video of the shown order plays it without changing the order
    rerender({ current: order[4] as string });
    expect(result.current.order).toEqual(order);
    expect(result.current.skip(-1)).toBe(order[3]);
  });

  it("shows the list's own order with Shuffle off, and a new order once it is on again", () => {
    const list = listOf("switch");
    const { result } = renderHook(() => usePlayQueue(list, "c"));
    act(() => {
      result.current.setShuffle(false);
    });
    expect(result.current.order).toEqual(["a", "b", "c", "d", "e", "f"]);
    act(() => {
      result.current.setShuffle(true);
    });
    expect(result.current.order[0]).toBe("c");
  });

  it("starts a new order from the picked video once the list is restarted", () => {
    const list = listOf("restart");
    const { result, rerender } = renderHook(({ current }) => usePlayQueue(list, current), {
      initialProps: { current: "a" },
    });
    restartList(list.id);
    rerender({ current: "f" });
    expect(result.current.order[0]).toBe("f");
  });

  it("follows a list that changes while it plays: a gone video drops out, a new one comes last", () => {
    const { result, rerender } = renderHook(({ list }) => usePlayQueue(list, "c"), {
      initialProps: { list: listOf("change") },
    });
    const order = result.current.order;
    const changed = listOf("change");
    changed.videos = [
      ...changed.videos.filter((video) => video.videoId !== order[1]),
      { videoId: "g", title: "g", author: "Mariza", lengthSeconds: 1 },
    ];

    rerender({ list: changed });
    expect(result.current.order).toEqual([...order.filter((id) => id !== order[1]), "g"]);
  });

  it("keeps a list that does not shuffle in its own order", () => {
    const { result } = renderHook(() => usePlayQueue(listOf("feed", false), "d"));
    expect(result.current.shuffle).toBe(false);
    expect(result.current.order).toEqual(["a", "b", "c", "d", "e", "f"]);
  });
});
