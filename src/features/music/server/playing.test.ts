import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import type { VideoResult } from "@/features/music/server/invidious";

const { mockGetVideo, mockInvidious, mockGetSkipSegments, mockGetList } = vi.hoisted(() => ({
  mockGetVideo: vi.fn<(id: string) => Promise<VideoResult>>(),
  mockInvidious: vi.fn<(path: string) => Promise<Response>>(),
  mockGetSkipSegments: vi.fn<(id: string, chosen: readonly string[]) => Promise<unknown[]>>(() =>
    Promise.resolve([{ start: 1, end: 2, category: "sponsor" }]),
  ),
  mockGetList: vi.fn<(list: unknown, userId?: string) => Promise<unknown>>(() =>
    Promise.resolve(null),
  ),
}));
vi.mock("@/features/music/server/invidious", () => ({
  getVideo: mockGetVideo,
  invidious: mockInvidious,
}));
vi.mock("@/features/music/server/sponsorblock", () => ({ getSkipSegments: mockGetSkipSegments }));
vi.mock("@/features/music/server/playback-list", () => ({ getPlaybackList: mockGetList }));

const { getPlaying, getSong } = await import("@/features/music/server/playing");

const USER = { id: "u1", skipCategories: ["sponsor"] };
const LIST = { id: "WL", title: null, videos: [], shuffles: false };
const VIDEO = { videoId: "dQw4w9WgXcQ", title: "Never Gonna Give You Up" };

beforeEach(() => {
  vi.clearAllMocks();
});

describe("getPlaying", () => {
  it("brings the video with the Skip Segment kinds the user chose, and its list", async () => {
    mockGetVideo.mockResolvedValue({ ok: true, video: VIDEO } as VideoResult);
    mockGetList.mockResolvedValueOnce(LIST);

    const data = await getPlaying("dQw4w9WgXcQ", "WL", USER);

    expect(mockGetSkipSegments).toHaveBeenCalledWith("dQw4w9WgXcQ", ["sponsor"]);
    expect(mockGetList).toHaveBeenCalledWith("WL", "u1", "dQw4w9WgXcQ");
    expect(data).toEqual({
      ok: true,
      video: VIDEO,
      segments: [{ start: 1, end: 2, category: "sponsor" }],
      list: LIST,
    });
  });

  it("says why a video cannot play, and still brings its list for Autoplay", async () => {
    mockGetVideo.mockResolvedValue({ ok: false, reason: "unavailable" });
    mockGetList.mockResolvedValueOnce(LIST);

    expect(await getPlaying("dQw4w9WgXcQ", "WL", USER)).toEqual({
      ok: false,
      reason: "unavailable",
      videoId: "dQw4w9WgXcQ",
      list: LIST,
    });
  });

  it("plays a video alone without a list", async () => {
    mockGetVideo.mockResolvedValue({ ok: true, video: VIDEO } as VideoResult);

    await getPlaying("dQw4w9WgXcQ", null, USER);

    expect(mockGetList).toHaveBeenCalledWith(undefined, "u1", "dQw4w9WgXcQ");
  });
});

describe("getSong", () => {
  const track = {
    song: "Never Gonna Give You Up",
    artist: "Rick Astley",
    album: "Whenever You Need Somebody",
  };
  const tracks = (...musicTracks: unknown[]) =>
    Promise.resolve(new Response(JSON.stringify({ musicTracks })));

  it("names the one song YouTube lists for the video", async () => {
    mockInvidious.mockReturnValueOnce(tracks(track));

    expect(await getSong("dQw4w9WgXcQ")).toEqual(track);
    expect(mockInvidious.mock.calls[0]?.[0]).toBe("api/v1/videos/dQw4w9WgXcQ?fields=musicTracks");
  });

  it("names none for no music section or a mix of songs", async () => {
    mockInvidious
      .mockReturnValueOnce(Promise.resolve(new Response("{}")))
      .mockReturnValueOnce(tracks(track, track));

    expect(await getSong("dQw4w9WgXcQ")).toBeNull();
    expect(await getSong("dQw4w9WgXcQ")).toBeNull();
  });

  it("throws while Invidious is down", async () => {
    mockInvidious
      .mockReturnValueOnce(Promise.resolve(new Response(null, { status: 500 })))
      .mockReturnValueOnce(Promise.reject(new Error("offline")));

    await expect(getSong("dQw4w9WgXcQ")).rejects.toThrow("Invidious is down");
    await expect(getSong("dQw4w9WgXcQ")).rejects.toThrow("Invidious is down");
  });
});
