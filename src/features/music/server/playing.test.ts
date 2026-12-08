import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import type { VideoResult } from "@/features/music/server/invidious";

const { mockGetVideo, mockGetSkipSegments, mockGetList } = vi.hoisted(() => ({
  mockGetVideo: vi.fn<(id: string) => Promise<VideoResult>>(),
  mockGetSkipSegments: vi.fn<(id: string, chosen: readonly string[]) => Promise<unknown[]>>(() =>
    Promise.resolve([{ start: 1, end: 2, category: "sponsor" }]),
  ),
  mockGetList: vi.fn<(list: unknown, userId?: string) => Promise<unknown>>(() =>
    Promise.resolve(null),
  ),
}));
vi.mock("@/features/music/server/invidious", () => ({ getVideo: mockGetVideo }));
vi.mock("@/features/music/server/sponsorblock", () => ({ getSkipSegments: mockGetSkipSegments }));
vi.mock("@/features/music/server/playback-list", () => ({ getPlaybackList: mockGetList }));

const { getPlaying } = await import("@/features/music/server/playing");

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
