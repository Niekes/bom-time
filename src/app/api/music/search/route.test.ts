import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import type { SearchPage } from "@/features/music/types/search";

const { mockGetSession } = vi.hoisted(() => ({ mockGetSession: vi.fn<() => Promise<unknown>>() }));
// One level below getUser, so the real session check runs
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession: mockGetSession } } }));
vi.mock("next/headers", () => ({ headers: () => Promise.resolve(new Headers()) }));
vi.mock("@/features/music/server/progress", () => ({
  withProgress: (_userId: string, page: unknown) => Promise.resolve(page),
}));
const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);
// Set before the route loads, so the real env module reads it
vi.stubEnv("INVIDIOUS_URL", "http://invidious:3000");

const { GET } = await import("@/app/api/music/search/route");
const suggestionsRoute = await import("@/app/api/music/search/suggestions/route");

const VIDEO = {
  type: "video",
  videoId: "VGgIlLfVEmQ",
  title: "Estranha forma de vida",
  author: "Amália Rodrigues - Official",
  lengthSeconds: 222,
  published: 1575565779,
  liveNow: false,
  isUpcoming: false,
};
const avatar = (url: string) => [
  { url: url.replace("=s176", "=s48"), width: 48 },
  { url, width: 176 },
];
const CHANNEL = {
  type: "channel",
  authorId: "UC8CgXY0aUdnfMyBFnCUyUtQ",
  author: "Amália Rodrigues - Official",
  subCount: 82900,
  authorThumbnails: avatar("https://yt3.ggpht.com/RSAX2nQo=s176-c-k-c0x00ffffff-no-rj-mo"),
};

const search = (query: string) =>
  GET(new Request(`http://localhost/api/music/search?${query}`), {});
const page = async (query: string) => (await (await search(query)).json()) as SearchPage;
const upstream = (byType: Record<string, unknown>) => {
  fetchMock.mockImplementation((url) => {
    const type = new URL(url as string).searchParams.get("type") ?? "";
    const body = byType[type];
    return Promise.resolve(body ? Response.json(body) : new Response(null, { status: 500 }));
  });
};

beforeEach(() => {
  vi.clearAllMocks();
  mockGetSession.mockResolvedValue({ user: { id: "u1" } });
});

describe("GET /api/music/search", () => {
  it("rejects a visitor", async () => {
    mockGetSession.mockResolvedValue(null);

    expect((await search("q=fado")).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects an empty query or a page out of range", async () => {
    for (const query of ["q=", "q=%20%20", "q=fado&page=0", "q=fado&page=21"]) {
      expect((await search(query)).status).toBe(400);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("opens the first page with matching channels, then videos through the proxy", async () => {
    upstream({
      all: [
        { type: "playlist", title: "x" },
        VIDEO,
        { ...VIDEO, videoId: "liveliveliv", liveNow: true },
      ],
      channel: [CHANNEL, CHANNEL, CHANNEL, { ...CHANNEL, authorId: "UC4" }],
    });

    const res = await search("q=am%C3%A1lia%20rodrigues");

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "http://invidious:3000/api/v1/search?q=am%C3%A1lia+rodrigues&page=1&type=all",
    );
    expect(await res.json()).toEqual({
      items: [
        ...Array.from({ length: 3 }, () => ({
          type: "channel",
          channelId: "UC8CgXY0aUdnfMyBFnCUyUtQ",
          name: "Amália Rodrigues - Official",
          subCount: 82900,
          thumbnail: "/api/music/stream/ggpht/RSAX2nQo=s176-c-k-c0x00ffffff-no-rj-mo",
        })),
        {
          type: "video",
          videoId: "VGgIlLfVEmQ",
          title: "Estranha forma de vida",
          author: "Amália Rodrigues - Official",
          lengthSeconds: 222,
          published: 1575565779,
          thumbnail: "/api/music/stream/vi/VGgIlLfVEmQ/mqdefault.jpg",
        },
      ],
      next: 2,
    });
  });
});

describe("GET /api/music/search: Playlist Search", () => {
  it("asks YouTube for playlists only, without the channels on top", async () => {
    const playlist = {
      type: "playlist",
      playlistId: "PLOHoVaTp8R7dfrJW5pumS0iD_dhlXKv17",
      title: "Fado",
      author: "Someone",
      videoCount: 12,
      playlistThumbnail: "https://i.ytimg.com/vi/VGgIlLfVEmQ/hqdefault.jpg",
    };
    upstream({ playlist: [playlist], channel: [CHANNEL] });

    const result = await page("q=fado&type=playlist");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "http://invidious:3000/api/v1/search?q=fado&page=1&type=playlist",
    );
    expect(result.items.map((item) => item.type)).toEqual(["playlist"]);
  });

  it("rejects any other type", async () => {
    expect((await search("q=fado&type=channel")).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("GET /api/music/search: later pages and failures", () => {
  it("asks only for videos after the first page, and stops when YouTube runs dry", async () => {
    upstream({ all: [VIDEO] });
    expect((await page("q=fado&page=2")).next).toBe(3);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    upstream({ all: [] });
    expect(await page("q=fado&page=3")).toEqual({ items: [], next: null });
    upstream({ all: [VIDEO] });
    expect((await page("q=fado&page=20")).next).toBeNull();
  });

  it("keeps protocol-relative avatars and drops ones it cannot proxy", async () => {
    upstream({
      all: [],
      channel: [
        { ...CHANNEL, authorThumbnails: avatar("//yt3.ggpht.com/ytc/AIdro_k=s176-c") },
        { ...CHANNEL, authorId: "UC2", authorThumbnails: avatar("https://example.com/a.jpg") },
        { ...CHANNEL, authorId: "UC3", authorThumbnails: [] },
      ],
    });

    const { items } = (await page("q=fado")) as {
      items: { thumbnail: unknown }[];
    };

    expect(items.map((item) => item.thumbnail)).toEqual([
      "/api/music/stream/ggpht/ytc/AIdro_k=s176-c",
      null,
      null,
    ]);
  });

  it("still shows the videos when the channel search fails", async () => {
    upstream({ all: [VIDEO] });

    expect((await page("q=fado")).items).toHaveLength(1);
  });

  it("answers 502 when Invidious fails or cannot be reached", async () => {
    upstream({});
    expect((await search("q=fado")).status).toBe(502);

    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    expect((await search("q=fado")).status).toBe(502);

    fetchMock.mockImplementation(() => Promise.resolve(new Response("<html>")));
    expect((await search("q=fado")).status).toBe(502);
  });
});

describe("GET /api/music/search: playlists", () => {
  it("shows playlists with their first video's thumbnail through the proxy, but no mixes", async () => {
    const playlist = {
      type: "playlist",
      title: "Fado classics",
      playlistId: "PLxePK_DcKeKgkWmn6ZHauu6jAArZ52kZV",
      playlistThumbnail: "https://i.ytimg.com/vi/VGgIlLfVEmQ/hq720.jpg?sqp=abc",
      author: "Someone",
      authorId: "UC8CgXY0aUdnfMyBFnCUyUtQ",
      videoCount: 32,
      videos: [],
    };
    upstream({
      all: [
        playlist,
        { ...playlist, playlistId: "PL2xePK_DcKeKgkWmn6Z", playlistThumbnail: "https://x/y.jpg" },
        { ...playlist, playlistId: "RDVGgIlLfVEmQ" },
      ],
    });

    expect((await page("q=fado&page=2")).items).toEqual([
      {
        type: "playlist",
        playlistId: "PLxePK_DcKeKgkWmn6ZHauu6jAArZ52kZV",
        title: "Fado classics",
        author: "Someone",
        videoCount: 32,
        thumbnail: "/api/music/stream/vi/VGgIlLfVEmQ/mqdefault.jpg",
      },
      {
        type: "playlist",
        playlistId: "PL2xePK_DcKeKgkWmn6Z",
        title: "Fado classics",
        author: "Someone",
        videoCount: 32,
        thumbnail: null,
      },
    ]);
  });
});

const suggest = (query: string) =>
  suggestionsRoute.GET(new Request(`http://localhost/api/music/search/suggestions?${query}`), {});
const suggestions = async (query: string) =>
  ((await (await suggest(query)).json()) as { suggestions: string[] }).suggestions;

describe("GET /api/music/search/suggestions", () => {
  beforeEach(() => {
    mockGetSession.mockResolvedValue({ user: { id: "u1", locale: "de" } });
  });

  it("rejects a visitor", async () => {
    mockGetSession.mockResolvedValue(null);

    expect((await suggest("q=fado")).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a query shorter than two letters or longer than a search", async () => {
    for (const query of ["q=", "q=%20f%20", `q=${"a".repeat(201)}`]) {
      expect((await suggest(query)).status).toBe(400);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks YouTube in the region of the user's language", async () => {
    fetchMock.mockResolvedValue(Response.json({ query: "fado", suggestions: ["fado amália"] }));

    expect(await suggestions("q=fado")).toEqual(["fado amália"]);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "http://invidious:3000/api/v1/search/suggestions?q=fado&region=DE",
    );

    mockGetSession.mockResolvedValue({ user: { id: "u2", locale: "pt-BR" } });
    await suggest("q=forr%C3%B3");
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      "http://invidious:3000/api/v1/search/suggestions?q=forr%C3%B3&region=BR",
    );
  });

  it("answers no suggestions for a pasted YouTube link, which opens directly", async () => {
    for (const link of [
      "https://youtu.be/VGgIlLfVEmQ",
      "https://www.youtube.com/playlist?list=PLOHoVaTp8R7dfrJW5pumS0iD_dhlXKv17",
    ]) {
      expect(await suggestions(`q=${encodeURIComponent(link)}`)).toEqual([]);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("answers no suggestions when Invidious fails, cannot be reached or answers nonsense", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 500 }));
    expect(await suggestions("q=fado")).toEqual([]);

    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    expect(await suggestions("q=fado")).toEqual([]);

    fetchMock.mockResolvedValue(Response.json({ suggestions: [1, 2] }));
    expect(await suggestions("q=fado")).toEqual([]);
  });
});
