import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);
// Set before the module loads, so the real env module reads it
vi.stubEnv("SPONSORBLOCK_URL", "https://sponsor.example");

const { getSkipSegments } = await import("@/features/music/server/sponsorblock");
const { SKIP_CATEGORIES: ALL } = await import("@/const/skip-categories");

const ID = "RIwq2AL15Xk"; // sha256 starts with "f1d9"
const segment = (UUID: string, category: string, start: number, end: number) => ({
  UUID,
  category,
  segment: [start, end],
  actionType: "skip",
  votes: 3,
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe("getSkipSegments", () => {
  it("asks by hash prefix and keeps only this video's segments", async () => {
    fetchMock.mockResolvedValue(
      Response.json([
        { videoID: "otherVideo1", segments: [segment("x", "sponsor", 0, 9)] },
        {
          videoID: ID,
          segments: [segment("s1", "sponsor", 1.2, 26.4), segment("s2", "outro", 1180, 1192)],
        },
      ]),
    );

    expect(await getSkipSegments(ID, ALL)).toEqual([
      { id: "s1", category: "sponsor", start: 1.2, end: 26.4 },
      { id: "s2", category: "outro", start: 1180, end: 1192 },
    ]);
    const url = new URL(fetchMock.mock.calls[0]?.[0] as string);
    expect(url.origin + url.pathname).toBe("https://sponsor.example/api/skipSegments/f1d9");
    expect(url.searchParams.get("actionType")).toBe("skip");
    expect(JSON.parse(url.searchParams.get("categories") ?? "")).toEqual([
      "sponsor",
      "selfpromo",
      "interaction",
      "intro",
      "outro",
    ]);
  });

  it("is empty when SponsorBlock knows no segments for the video", async () => {
    fetchMock.mockResolvedValueOnce(new Response("Not Found", { status: 404 }));
    expect(await getSkipSegments(ID, ALL)).toEqual([]);

    fetchMock.mockResolvedValueOnce(Response.json([{ videoID: "otherVideo1", segments: [] }]));
    expect(await getSkipSegments(ID, ALL)).toEqual([]);
  });

  it("does not ask about an id that cannot be a video", async () => {
    expect(await getSkipSegments("nope", ALL)).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("is empty, never an error, when SponsorBlock fails", async () => {
    fetchMock.mockRejectedValueOnce(new DOMException("timed out", "TimeoutError"));
    expect(await getSkipSegments(ID, ALL)).toEqual([]);

    fetchMock.mockResolvedValueOnce(new Response("<html>"));
    expect(await getSkipSegments(ID, ALL)).toEqual([]);

    fetchMock.mockResolvedValueOnce(Response.json([{ videoID: ID, segments: [{ odd: true }] }]));
    expect(await getSkipSegments(ID, ALL)).toEqual([]);
  });
});

describe("getSkipSegments: the user's kinds", () => {
  it("asks only for the kinds the user chose, and not at all for none", async () => {
    fetchMock.mockResolvedValue(Response.json([]));

    await getSkipSegments(ID, ["outro", "sponsor", "unknown"]);
    const url = new URL(fetchMock.mock.calls[0]?.[0] as string);
    expect(JSON.parse(url.searchParams.get("categories") ?? "")).toEqual(["sponsor", "outro"]);

    expect(await getSkipSegments(ID, [])).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
