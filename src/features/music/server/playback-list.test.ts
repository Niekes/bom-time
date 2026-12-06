import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetPlaylist, mockListWatchLater, mockGetFeed, mockListWatched, mockChannelVideos } =
  vi.hoisted(() => ({
    mockGetPlaylist: vi.fn<(id: string) => Promise<unknown>>(),
    mockListWatchLater: vi.fn<(userId: string) => Promise<unknown[]>>(),
    mockGetFeed: vi.fn<(userId: string) => Promise<unknown>>(),
    mockListWatched: vi.fn<(userId: string, ids: string[]) => Promise<Set<string>>>(),
    mockChannelVideos: vi.fn<(id: string) => Promise<unknown>>(),
  }));
vi.mock("@/features/music/server/playlist", () => ({ getPlaylist: mockGetPlaylist }));
vi.mock("@/features/music/server/watch-later", () => ({
  listUnwatched: mockListWatchLater,
  listWatched: mockListWatched,
}));
vi.mock("@/features/music/server/feed", () => ({ getFeed: mockGetFeed }));
vi.mock("@/features/music/server/channel", () => ({ getChannelVideos: mockChannelVideos }));

const { getPlaybackList } = await import("@/features/music/server/playback-list");

const ID = "PLOHoVaTp8R7dfrJW5pumS0iD_dhlXKv17";
const VIDEO = { videoId: "dQw4w9WgXcQ", title: "Never Gonna Give You Up", lengthSeconds: 212 };
const CHANNEL = "UCuAXFkgsw1L7xaCfnd5JJOw";
const card = (videoId: string) => ({
  ...VIDEO,
  videoId,
  type: "video",
  author: "Rick Astley",
  published: 0,
  thumbnail: "",
});
const listed = (videoId: string) => ({ ...VIDEO, videoId });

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
    expect(await getPlaybackList("FEED", undefined)).toBeNull();
    expect(await getPlaybackList(ID, "u1")).toBeNull();
    expect(mockListWatchLater).not.toHaveBeenCalled();
  });
});

describe("getPlaybackList for the Feed and Channels", () => {
  it("plays the Feed in its order without the videos the user watched, but keeps the current one", async () => {
    const page = {
      subscribed: true,
      items: [card("a"), card("b"), card("c"), card("d")],
    };
    mockGetFeed.mockResolvedValue(page);
    mockListWatched.mockResolvedValue(new Set(["b", "c"]));

    expect(await getPlaybackList("FEED", "u1", "b")).toEqual({
      id: "FEED",
      title: null,
      videos: [listed("a"), listed("b"), listed("d")],
      shuffles: false,
    });
    expect(mockGetFeed).toHaveBeenCalledWith("u1");
    expect(mockListWatched).toHaveBeenCalledWith("u1", ["a", "b", "c", "d"]);
  });

  it("plays a Channel's first page in its order, watched videos too, named after the channel", async () => {
    mockChannelVideos.mockResolvedValue({
      ok: true,
      page: { items: [card("a"), card("b")], next: "more" },
    });

    expect(await getPlaybackList(CHANNEL, "u1", "a")).toEqual({
      id: CHANNEL,
      title: "Rick Astley",
      videos: [listed("a"), listed("b")],
      shuffles: false,
    });
    expect(mockChannelVideos).toHaveBeenCalledWith(CHANNEL);
    expect(mockGetPlaylist).not.toHaveBeenCalled();
  });

  it("plays a Channel video alone when it is not on the first page, or the channel fails", async () => {
    mockChannelVideos.mockResolvedValueOnce({ ok: true, page: { items: [card("a")], next: null } });
    mockChannelVideos.mockResolvedValueOnce({ ok: false });

    expect(await getPlaybackList(CHANNEL, "u1", "z")).toBeNull();
    expect(await getPlaybackList(CHANNEL, "u1", "a")).toBeNull();
  });
});
