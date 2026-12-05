import { describe, expect, it, vi } from "vite-plus/test";

import type { getChannelVideos } from "@/features/music/server/channel";

const { mockList, mockVideos } = vi.hoisted(() => ({
  mockList: vi.fn<(userId: string) => Promise<{ channelId: string }[]>>(),
  mockVideos: vi.fn<typeof getChannelVideos>(),
}));
vi.mock("@/features/music/server/subscriptions", () => ({ listSubscriptions: mockList }));
vi.mock("@/features/music/server/channel", () => ({ getChannelVideos: mockVideos }));

const { getFeed } = await import("@/features/music/server/feed");

const AN_HOUR_AGO = Date.now() / 1000 - 3600;
const video = (videoId: string) => ({
  type: "video" as const,
  videoId,
  title: videoId,
  author: "a",
  lengthSeconds: 60,
  published: AN_HOUR_AGO,
  thumbnail: "t",
});

describe("getFeed", () => {
  it("leaves out a channel Invidious cannot load", async () => {
    mockList.mockResolvedValue([{ channelId: "UCa" }, { channelId: "UCb" }]);
    mockVideos.mockImplementation((id) =>
      Promise.resolve(
        id === "UCa" ? { ok: true, page: { items: [video("a")], next: null } } : { ok: false },
      ),
    );

    const feed = await getFeed("u1");

    expect(mockList).toHaveBeenCalledWith("u1");
    expect(feed).toEqual({ subscribed: true, items: [video("a")] });
  });

  it("says when the user follows no channel", async () => {
    mockList.mockResolvedValue([]);

    expect(await getFeed("u1")).toEqual({ subscribed: false, items: [] });
  });
});
