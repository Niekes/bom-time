import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetPlaylist, mockListWatchLater } = vi.hoisted(() => ({
  mockGetPlaylist: vi.fn<(id: string) => Promise<unknown>>(),
  mockListWatchLater: vi.fn<(userId: string) => Promise<unknown[]>>(),
}));
vi.mock("@/features/music/server/playlist", () => ({ getPlaylist: mockGetPlaylist }));
vi.mock("@/features/music/server/watch-later", () => ({ listUnwatched: mockListWatchLater }));

const { getPlaybackList } = await import("@/features/music/server/playback-list");

const ID = "PLOHoVaTp8R7dfrJW5pumS0iD_dhlXKv17";
const VIDEO = { videoId: "dQw4w9WgXcQ", title: "Never Gonna Give You Up", lengthSeconds: 212 };

beforeEach(() => {
  vi.clearAllMocks();
});

describe("getPlaybackList", () => {
  it("plays the user's Watch Later in its order, without Shuffle or the videos they watched", async () => {
    const entry = (videoId: string) => ({
      ...VIDEO,
      videoId,
      author: "Rick Astley",
      authorId: "UCuAXFkgsw1L7xaCfnd5JJOw",
    });
    mockListWatchLater.mockResolvedValue([entry("dQw4w9WgXcQ")]);

    expect(await getPlaybackList("WL", "u1")).toEqual({
      id: "WL",
      title: null,
      videos: [VIDEO],
      shuffles: false,
    });
    expect(mockListWatchLater).toHaveBeenCalledWith("u1");
  });

  it("plays a Playlist with Shuffle", async () => {
    mockGetPlaylist.mockResolvedValue({
      ok: true,
      playlist: { playlistId: ID, title: "KPop", author: "Charts", videoCount: 1, videos: [VIDEO] },
    });

    expect(await getPlaybackList(ID, "u1")).toEqual({
      id: ID,
      title: "KPop",
      videos: [VIDEO],
      shuffles: true,
    });
  });

  it("plays the video alone without a list, a user for Watch Later, or a playlist that loads", async () => {
    mockGetPlaylist.mockResolvedValue({ ok: false });

    expect(await getPlaybackList(undefined, "u1")).toBeNull();
    expect(await getPlaybackList(["a", "b"], "u1")).toBeNull();
    expect(await getPlaybackList("WL", undefined)).toBeNull();
    expect(await getPlaybackList(ID, "u1")).toBeNull();
    expect(mockListWatchLater).not.toHaveBeenCalled();
  });
});
