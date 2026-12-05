import { afterEach, describe, expect, it, vi } from "vite-plus/test";

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);
// Set before the module loads, so the real env module reads it
vi.stubEnv("INVIDIOUS_URL", "http://invidious:3000");

const { getChannel, getChannelVideos } = await import("@/features/music/server/channel");

const ID = "UCuAXFkgsw1L7xaCfnd5JJOw";
const json = (body: unknown, status = 200) => Response.json(body, { status });
const video = (videoId: string, extra: object = {}) => ({
  type: "video",
  videoId,
  title: `Video ${videoId}`,
  author: "Rick Astley",
  lengthSeconds: 212,
  published: 1700000000,
  liveNow: false,
  isUpcoming: false,
  ...extra,
});

afterEach(() => {
  fetchMock.mockReset();
});

describe("getChannel", () => {
  it("returns the header with the avatar on the stream proxy, cached for minutes", async () => {
    fetchMock.mockResolvedValue(
      json({
        authorId: ID,
        author: "Rick Astley",
        subCount: 4560000,
        description: "Never gonna give you up",
        authorThumbnails: [
          { url: "https://yt3.googleusercontent.com/abc=s48-c-k", width: 48 },
          { url: "https://yt3.googleusercontent.com/abc=s176-c-k", width: 176 },
        ],
      }),
    );

    expect(await getChannel(ID)).toEqual({
      ok: true,
      channel: {
        channelId: ID,
        name: "Rick Astley",
        subCount: 4560000,
        description: "Never gonna give you up",
        thumbnail: "/api/music/stream/ggpht/abc=s176-c-k",
      },
    });
    expect(fetchMock).toHaveBeenCalledWith(`http://invidious:3000/api/v1/channels/${ID}`, {
      next: { revalidate: 600 },
    });
  });

  it("is not found for an unknown channel or an id that cannot be one", async () => {
    fetchMock.mockResolvedValue(json({ error: "This channel does not exist." }, 404));

    expect(await getChannel(ID)).toEqual({ ok: false, reason: "notFound" });
    expect(await getChannel("../api/v1/stats")).toEqual({ ok: false, reason: "notFound" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("blames the backend when Invidious fails, is unreachable or answers garbage", async () => {
    fetchMock.mockResolvedValueOnce(json({ error: "boom" }, 500));
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    fetchMock.mockResolvedValueOnce(new Response("<html>"));

    for (let i = 0; i < 3; i++) {
      expect(await getChannel(ID)).toEqual({ ok: false, reason: "upstream" });
    }
  });
});

describe("getChannelVideos", () => {
  it("returns the videos without live or upcoming streams, and the next token", async () => {
    fetchMock.mockResolvedValue(
      json({
        videos: [
          video("aaaaaaaaaaa"),
          video("bbbbbbbbbbb", { liveNow: true }),
          video("ccccccccccc", { isUpcoming: true }),
        ],
        continuation: "4qmFsg-x_y=",
      }),
    );

    const result = await getChannelVideos(ID);

    expect(result).toEqual({
      ok: true,
      page: {
        items: [
          {
            type: "video",
            videoId: "aaaaaaaaaaa",
            title: "Video aaaaaaaaaaa",
            author: "Rick Astley",
            lengthSeconds: 212,
            published: 1700000000,
            thumbnail: "/api/music/stream/vi/aaaaaaaaaaa/mqdefault.jpg",
          },
        ],
        next: "4qmFsg-x_y=",
      },
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`http://invidious:3000/api/v1/channels/${ID}/videos`);
  });

  it("asks for the next page by token, and ends when there is none", async () => {
    fetchMock.mockResolvedValue(json({ videos: [] }));

    expect(await getChannelVideos(ID, "4qmFsg-x_y=")).toEqual({
      ok: true,
      page: { items: [], next: null },
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `http://invidious:3000/api/v1/channels/${ID}/videos?continuation=4qmFsg-x_y%3D`,
    );
  });

  it("fails when Invidious does, and never asks about an id that cannot be a channel", async () => {
    fetchMock.mockResolvedValueOnce(json({ error: "boom" }, 500));
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    fetchMock.mockResolvedValueOnce(new Response("<html>"));

    for (let i = 0; i < 3; i++) expect(await getChannelVideos(ID)).toEqual({ ok: false });
    expect(await getChannelVideos("../api/v1/stats")).toEqual({ ok: false });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
