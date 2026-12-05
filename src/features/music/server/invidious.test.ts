import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

// Set before the module loads, so the real env module reads it
vi.stubEnv("INVIDIOUS_URL", "http://invidious:3000");

const { companionUrl, getVideo, streamFromInvidious } =
  await import("@/features/music/server/invidious");

const fetchMock = vi.fn<typeof fetch>();
const json = (body: unknown, status = 200) => Response.json(body, { status });

const VIDEO = {
  videoId: "dQw4w9WgXcQ",
  title: "Never Gonna Give You Up",
  description: "The official video",
  author: "Rick Astley",
  authorId: "UCuAXFkgsw1L7xaCfnd5JJOw",
  lengthSeconds: 212,
  published: 1256342400,
  viewCount: 1843938111,
  captions: [{ label: "English", languageCode: "en" }],
};

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe("companionUrl", () => {
  it("puts a stream path on the companion behind Invidious", () => {
    expect(companionUrl("/videoplayback?itag=140")).toBe(
      "http://invidious:3000/companion/videoplayback?itag=140",
    );
  });
});

describe("getVideo", () => {
  it("returns the trimmed video, cached for an hour", async () => {
    fetchMock.mockResolvedValue(
      json({
        ...VIDEO,
        captions: [{ label: "English", language_code: "en", url: "/api/v1/captions/x" }],
        authorThumbnails: [
          { url: "https://yt3.ggpht.com/abc=s48-c-k", width: 48 },
          { url: "https://yt3.ggpht.com/abc=s176-c-k", width: 176 },
        ],
        adaptiveFormats: [],
      }),
    );

    expect(await getVideo("dQw4w9WgXcQ")).toEqual({
      ok: true,
      video: { ...VIDEO, authorThumbnail: "/api/music/stream/ggpht/abc=s176-c-k" },
    });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/^http:\/\/invidious:3000\/api\/v1\/videos\/dQw4w9WgXcQ\?fields=/),
      { next: { revalidate: 3600 } },
    );
  });

  it("does not ask Invidious about an id that cannot be a video", async () => {
    expect(await getVideo("../../etc")).toEqual({ ok: false, reason: "notFound" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("getVideo: failures", () => {
  it("reports a video YouTube refuses as unavailable", async () => {
    fetchMock.mockResolvedValue(json({ error: "This video is unavailable" }, 500));

    expect(await getVideo("dQw4w9WgXcQ")).toEqual({ ok: false, reason: "unavailable" });
  });

  it("reports an answer Invidious cannot render as unavailable", async () => {
    fetchMock.mockResolvedValue(new Response("", { status: 200 }));

    expect(await getVideo("dQw4w9WgXcQ")).toEqual({ ok: false, reason: "unavailable" });
  });

  it("blames the backend when the companion fails", async () => {
    fetchMock.mockResolvedValue(
      json({ error: "Error while communicating with Invidious companion" }, 500),
    );

    expect(await getVideo("dQw4w9WgXcQ")).toEqual({ ok: false, reason: "upstream" });
  });

  it("blames the backend when Invidious answers without an error message", async () => {
    fetchMock.mockResolvedValue(new Response("Bad Gateway", { status: 502 }));

    expect(await getVideo("dQw4w9WgXcQ")).toEqual({ ok: false, reason: "upstream" });
  });

  it("blames the backend when Invidious is unreachable", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));

    expect(await getVideo("dQw4w9WgXcQ")).toEqual({ ok: false, reason: "upstream" });
  });
});

const get = (path: string, headers: HeadersInit = {}) =>
  new Request(`http://localhost/api/music/stream/${path}`, { headers });

describe("streamFromInvidious: allowed paths", () => {
  it("serves only the manifest, video playback, captions and thumbnails", async () => {
    for (const path of [
      "api/v1/stats",
      "companion/../api/v1/auth/feed",
      "api/manifest/dash/id/x",
      "api/v1/captions/dQw4w9WgXcQ",
      "vi/dQw4w9WgXcQ/maxres.jpg",
      "ggpht/../api/v1/stats",
      "ggpht/a/b",
    ]) {
      expect((await streamFromInvidious(path, get(path))).status).toBe(404);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("passes the caption label through", async () => {
    fetchMock.mockResolvedValue(
      new Response("WEBVTT", { headers: { "content-type": "text/vtt" } }),
    );
    const path = "companion/api/v1/captions/dQw4w9WgXcQ";

    const res = await streamFromInvidious(path, get(`${path}?label=English%20(auto)`));

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "http://invidious:3000/companion/api/v1/captions/dQw4w9WgXcQ?label=English%20(auto)",
    );
    expect(await res.text()).toBe("WEBVTT");
  });

  it("serves video thumbnails and channel avatars, cacheable", async () => {
    fetchMock.mockResolvedValue(
      new Response("jpg", {
        headers: { "content-type": "image/jpeg", "cache-control": "max-age=86400" },
      }),
    );

    for (const path of ["vi/dQw4w9WgXcQ/mqdefault.jpg", "ggpht/ytc/AIdro_k=s176-c-k"]) {
      const res = await streamFromInvidious(path, get(path));
      expect(res.headers.get("cache-control")).toBe("max-age=86400");
    }
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "http://invidious:3000/vi/dQw4w9WgXcQ/mqdefault.jpg",
      "http://invidious:3000/ggpht/ytc/AIdro_k=s176-c-k",
    ]);
  });
});

describe("streamFromInvidious: manifest", () => {
  it("asks for a local manifest and points its stream URLs at this proxy", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        "<MPD><BaseURL>/companion/videoplayback?itag=140&amp;id=1</BaseURL><BaseURL>/companion/videoplayback?itag=137</BaseURL></MPD>",
        { headers: { "content-type": "application/dash+xml", "content-length": "999" } },
      ),
    );
    const path = "api/manifest/dash/id/dQw4w9WgXcQ";

    const res = await streamFromInvidious(path, get(`${path}?local=false&evil=1`));

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "http://invidious:3000/api/manifest/dash/id/dQw4w9WgXcQ?local=true",
    );
    expect(res.headers.get("content-type")).toBe("application/dash+xml");
    expect(res.headers.get("content-length")).toBeNull();
    expect(await res.text()).toBe(
      "<MPD><BaseURL>/api/music/stream/companion/videoplayback?itag=140&amp;id=1</BaseURL><BaseURL>/api/music/stream/companion/videoplayback?itag=137</BaseURL></MPD>",
    );
  });

  it("passes a failed manifest on as a bare status, not as a manifest", async () => {
    fetchMock.mockResolvedValue(json({ error: "This video is unavailable" }, 500));
    const path = "api/manifest/dash/id/dQw4w9WgXcQ";

    const res = await streamFromInvidious(path, get(path));

    expect(res.status).toBe(500);
    expect(res.headers.get("content-type")).toBeNull();
  });
});

describe("streamFromInvidious: video", () => {
  it("streams a byte range of the video through, with its headers", async () => {
    fetchMock.mockResolvedValue(
      new Response("bytes", {
        status: 206,
        headers: {
          "content-type": "video/mp4",
          "content-length": "5",
          "content-range": "bytes 0-4/100",
          "accept-ranges": "bytes",
          "set-cookie": "x=1",
        },
      }),
    );
    const request = get("companion/videoplayback?itag=137&id=1", { range: "bytes=0-4" });

    const res = await streamFromInvidious("companion/videoplayback", request);

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("http://invidious:3000/companion/videoplayback?itag=137&id=1");
    expect(init).toEqual({ headers: { range: "bytes=0-4" }, signal: request.signal });
    expect(res.status).toBe(206);
    expect(Object.fromEntries(res.headers)).toEqual({
      "content-type": "video/mp4",
      "content-length": "5",
      "content-range": "bytes 0-4/100",
      "accept-ranges": "bytes",
    });
    expect(await res.text()).toBe("bytes");
  });

  it("answers 502 when Invidious cannot be reached or the browser went away", async () => {
    fetchMock.mockRejectedValue(new DOMException("aborted", "AbortError"));

    const res = await streamFromInvidious(
      "companion/videoplayback",
      get("companion/videoplayback"),
    );

    expect(res.status).toBe(502);
  });

  it("asks for the whole video when the browser sends no range", async () => {
    fetchMock.mockResolvedValue(new Response("all"));
    const request = get("companion/videoplayback?itag=140");

    await streamFromInvidious("companion/videoplayback", request);

    expect(fetchMock.mock.calls[0]?.[1]).toEqual({ headers: {}, signal: request.signal });
  });
});
