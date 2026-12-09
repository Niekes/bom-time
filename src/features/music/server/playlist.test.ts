import { afterEach, describe, expect, it, vi } from "vite-plus/test";

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);
vi.stubEnv("INVIDIOUS_URL", "http://invidious:3000");

const { getPlaylist, playlistVideoCount, MAX_PLAYLIST_VIDEOS } =
  await import("@/features/music/server/playlist");

const ID = "PLOHoVaTp8R7dfrJW5pumS0iD_dhlXKv17";
const entry = (index: number, extra: object = {}) => ({
  title: `Song ${String(index)}`,
  // Each video's own channel, not the Playlist's owner
  author: `Artist ${String(index)}`,
  videoId: `video${String(index).padStart(6, "0")}`,
  index,
  lengthSeconds: 200,
  liveNow: false,
  ...extra,
});
const page = (videoCount: number, indexes: number[]) =>
  Response.json({
    title: "Mix of the week",
    author: "Someone",
    videoCount,
    videos: indexes.map((index) => entry(index)),
  });
const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i);

afterEach(() => {
  fetchMock.mockReset();
});

describe("getPlaylist", () => {
  it("returns a small playlist from one page with each video's channel, leaving out deleted, private and live videos, but listing them", async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        title: "Mix of the week",
        author: "Someone",
        videoCount: 4,
        videos: [
          entry(0),
          entry(1, { title: "", lengthSeconds: 0 }),
          entry(2, { liveNow: true }),
          entry(3),
        ],
      }),
    );

    expect(await getPlaylist(ID)).toEqual({
      ok: true,
      playlist: {
        playlistId: ID,
        title: "Mix of the week",
        author: "Someone",
        videoCount: 4,
        videos: [
          { videoId: "video000000", title: "Song 0", author: "Artist 0", lengthSeconds: 200 },
          { videoId: "video000003", title: "Song 3", author: "Artist 3", lengthSeconds: 200 },
        ],
      },
      listed: ["video000000", "video000001", "video000002", "video000003"],
    });
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledWith(`http://invidious:3000/api/v1/playlists/${ID}?page=1`, {
      next: { revalidate: 3600 },
    });
  });

  it("joins Invidious's overlapping pages of a long playlist in order, up to the first 500", async () => {
    // Invidious's pages hold about 200 videos and overlap: page 2 starts at 50, page 3 at 150
    fetchMock.mockImplementation((url) => {
      const n = Number(new URL(url as string).searchParams.get("page"));
      return Promise.resolve(
        page(900, n === 1 ? range(0, 200) : range(n * 100 - 150, n * 100 + 50)),
      );
    });

    const result = await getPlaylist(ID);

    if (!result.ok) throw new Error("expected a playlist");
    expect(result.playlist.videoCount).toBe(900);
    // Longer than Music plays: not read whole, so no video counts as having left
    expect(result.listed).toBeNull();
    expect(result.playlist.videos.map((v) => v.title)).toEqual(
      range(0, MAX_PLAYLIST_VIDEOS).map((i) => `Song ${String(i)}`),
    );
  });
});

describe("getPlaylist: failures", () => {
  it("keeps the pages it got when a later one fails, but lists nothing, as it was not read whole", async () => {
    fetchMock.mockImplementation((url) => {
      const n = Number(new URL(url as string).searchParams.get("page"));
      return Promise.resolve(
        n === 1 ? page(300, range(0, 200)) : new Response(null, { status: 500 }),
      );
    });

    const result = await getPlaylist(ID);

    expect(result.ok && result.playlist.videos).toHaveLength(200);
    expect(result.ok && result.listed).toBeNull();
  });

  it("fails for a playlist YouTube refuses, Invidious down or garbled, or an id that is no playlist", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ error: "status code 400" }, { status: 500 }));
    expect(await getPlaylist(ID)).toEqual({ ok: false });

    fetchMock.mockRejectedValueOnce(new Error("down"));
    expect(await getPlaylist(ID)).toEqual({ ok: false });

    fetchMock.mockResolvedValueOnce(new Response("<html>"));
    expect(await getPlaylist(ID)).toEqual({ ok: false });

    expect(await getPlaylist("RDdQw4w9WgXcQ")).toEqual({ ok: false });
    expect(await getPlaylist("../videos")).toEqual({ ok: false });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});

describe("playlistVideoCount", () => {
  it("asks only for the first page for YouTube's count, and is null for one that fails or a mix", async () => {
    fetchMock.mockResolvedValueOnce(page(900, [0]));
    expect(await playlistVideoCount(ID)).toBe(900);
    fetchMock.mockResolvedValueOnce(Response.json({ error: "gone" }, { status: 500 }));
    expect(await playlistVideoCount(ID)).toBeNull();
    expect(await playlistVideoCount("RDdQw4w9WgXcQ")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
