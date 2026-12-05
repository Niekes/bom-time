import { describe, expect, it } from "vite-plus/test";

import type { SearchVideo } from "@/features/music/types/search";
import { mergeFeed } from "@/features/music/utils/feed";

const NOW = 1_800_000_000;
const DAY = 24 * 3600;
const video = (videoId: string, daysAgo: number): SearchVideo => ({
  type: "video",
  videoId,
  title: videoId,
  author: "a",
  lengthSeconds: 60,
  published: NOW - daysAgo * DAY,
  thumbnail: "t",
});
const ids = (videos: SearchVideo[]) => videos.map((v) => v.videoId);

describe("mergeFeed", () => {
  it("merges the channels newest first", () => {
    expect(ids(mergeFeed([[video("a", 1), video("c", 5)], [video("b", 3)]], NOW))).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  it("keeps the last 30 days only", () => {
    expect(ids(mergeFeed([[video("new", 30), video("old", 31)]], NOW))).toEqual(["new"]);
  });

  it("shows at most 100 videos and each video once", () => {
    const many = Array.from({ length: 120 }, (_, i) => video(`v${String(i)}`, i / 10));

    const feed = mergeFeed([many, [video("v0", 0)]], NOW);

    expect(feed).toHaveLength(100);
    expect(new Set(ids(feed)).size).toBe(100);
  });

  it("is empty without channels", () => {
    expect(mergeFeed([], NOW)).toEqual([]);
  });
});
