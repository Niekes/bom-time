import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import type { VideoResult } from "@/features/music/server/invidious";

const { mockGetVideo, mockKnown, mockGetSkipSegments, mockGetList } = vi.hoisted(() => ({
  mockGetVideo: vi.fn<(id: string) => Promise<VideoResult>>(),
  // YouTube no longer knows the video, unless a test says otherwise
  mockKnown: vi.fn<(id: string) => Promise<boolean>>(() => Promise.resolve(false)),
  mockGetSkipSegments: vi.fn<(id: string, chosen: readonly string[]) => Promise<unknown[]>>(() =>
    Promise.resolve([{ start: 1, end: 2, category: "sponsor" }]),
  ),
  mockGetList: vi.fn<(list: unknown, userId?: string) => Promise<unknown>>(() =>
    Promise.resolve(null),
  ),
}));
vi.mock("@/features/music/server/invidious", () => ({
  getVideo: mockGetVideo,
  knownToYoutube: mockKnown,
}));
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

describe("getPlaying: a video YouTube refuses", () => {
  it("is blocked, not unavailable, while YouTube still knows it", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mockGetVideo.mockResolvedValue({ ok: false, reason: "unavailable" });
    mockKnown.mockResolvedValueOnce(true);

    expect(await getPlaying("dQw4w9WgXcQ", null, USER)).toMatchObject({ reason: "blocked" });
    expect(mockKnown).toHaveBeenCalledWith("dQw4w9WgXcQ");
    expect(log).toHaveBeenCalledWith("YouTube refuses a video for now", "dQw4w9WgXcQ");
    log.mockRestore();
  });

  it("does not ask YouTube when the backend is down", async () => {
    mockGetVideo.mockResolvedValue({ ok: false, reason: "upstream" });

    expect(await getPlaying("dQw4w9WgXcQ", null, USER)).toMatchObject({ reason: "upstream" });
    expect(mockKnown).not.toHaveBeenCalled();
  });
});
