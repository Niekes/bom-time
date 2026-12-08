import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

// Set before the module loads, so the real env module reads it
vi.stubEnv("INVIDIOUS_URL", "http://invidious:3000");

const youtubeFetch = vi.hoisted(() =>
  vi.fn<(url: string, init: RequestInit) => Promise<Response>>(),
);
vi.mock("undici", async (importOriginal) => ({
  ...(await importOriginal<typeof import("undici")>()),
  fetch: youtubeFetch,
}));

const { streamFromInvidious } = await import("@/features/music/server/stream");

const fetchMock = vi.fn<typeof fetch>();
const json = (body: unknown, status = 200) => Response.json(body, { status });

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  youtubeFetch.mockReset();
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
      "companion/videoplayback",
      "googlevideo/evil.com/videoplayback",
      "googlevideo/rr1.googlevideo.com.evil.com/videoplayback",
      "googlevideo/rr1.googlevideo.com/../videoplayback",
      "googlevideo/rr1.googlevideo.com/generate_204",
    ]) {
      expect((await streamFromInvidious(path, get(path))).status).toBe(404);
    }
    expect(fetchMock).not.toHaveBeenCalled();
    expect(youtubeFetch).not.toHaveBeenCalled();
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

    for (const path of [
      "vi/dQw4w9WgXcQ/mqdefault.jpg",
      "vi/dQw4w9WgXcQ/hqdefault.jpg",
      "ggpht/ytc/AIdro_k=s176-c-k",
    ]) {
      const res = await streamFromInvidious(path, get(path));
      expect(res.headers.get("cache-control")).toBe("max-age=86400");
    }
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "http://invidious:3000/vi/dQw4w9WgXcQ/mqdefault.jpg",
      "http://invidious:3000/vi/dQw4w9WgXcQ/hqdefault.jpg",
      "http://invidious:3000/ggpht/ytc/AIdro_k=s176-c-k",
    ]);
  });
});

describe("streamFromInvidious: manifest", () => {
  it("asks for YouTube's own stream addresses and points them at this proxy", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        "<MPD><BaseURL>https://rr1---sn-ab5l6n7y.googlevideo.com/videoplayback?itag=140&amp;id=1</BaseURL><BaseURL>https://rr2---sn-q4fl6n6s.googlevideo.com/videoplayback?itag=137</BaseURL></MPD>",
        { headers: { "content-type": "application/dash+xml", "content-length": "999" } },
      ),
    );
    const path = "api/manifest/dash/id/dQw4w9WgXcQ";

    const res = await streamFromInvidious(path, get(`${path}?local=true&evil=1`));

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "http://invidious:3000/api/manifest/dash/id/dQw4w9WgXcQ",
    );
    expect(res.headers.get("content-type")).toBe("application/dash+xml");
    expect(res.headers.get("content-length")).toBeNull();
    expect(await res.text()).toBe(
      "<MPD><BaseURL>/api/music/stream/googlevideo/rr1---sn-ab5l6n7y.googlevideo.com/videoplayback?itag=140&amp;id=1</BaseURL><BaseURL>/api/music/stream/googlevideo/rr2---sn-q4fl6n6s.googlevideo.com/videoplayback?itag=137</BaseURL></MPD>",
    );
  });

  it("refuses a manifest with a stream address it cannot point at this proxy", async () => {
    fetchMock.mockResolvedValue(
      new Response("<MPD><BaseURL>https://example.com/videoplayback?itag=140</BaseURL></MPD>"),
    );
    const path = "api/manifest/dash/id/dQw4w9WgXcQ";

    expect((await streamFromInvidious(path, get(path))).status).toBe(502);
  });

  it("passes a failed manifest on as a bare status, not as a manifest", async () => {
    fetchMock.mockResolvedValue(json({ error: "This video is unavailable" }, 500));
    const path = "api/manifest/dash/id/dQw4w9WgXcQ";

    const res = await streamFromInvidious(path, get(path));

    expect(res.status).toBe(500);
    expect(res.headers.get("content-type")).toBeNull();
  });

  it("answers 502 when Invidious cannot be reached", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    const path = "api/manifest/dash/id/dQw4w9WgXcQ";

    expect((await streamFromInvidious(path, get(path))).status).toBe(502);
  });
});

const PATH = "googlevideo/rr1---sn-ab5l6n7y.googlevideo.com/videoplayback";

describe("streamFromInvidious: video", () => {
  it("fetches a byte range from YouTube itself and streams it through, with its headers", async () => {
    youtubeFetch.mockResolvedValue(
      new Response("bytes", {
        status: 206,
        headers: {
          "content-type": "audio/mp4",
          "content-length": "5",
          "content-range": "bytes 0-4/100",
          "accept-ranges": "bytes",
          "set-cookie": "x=1",
        },
      }),
    );
    const request = get(`${PATH}?itag=140&id=1`, { range: "bytes=0-4" });

    const res = await streamFromInvidious(PATH, request);

    const [url, init] = youtubeFetch.mock.calls[0] ?? [];
    expect(url).toBe("https://rr1---sn-ab5l6n7y.googlevideo.com/videoplayback?itag=140&id=1");
    expect(init).toMatchObject({ headers: { range: "bytes=0-4" }, signal: request.signal });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(res.status).toBe(206);
    expect(Object.fromEntries(res.headers)).toEqual({
      "content-type": "audio/mp4",
      "content-length": "5",
      "content-range": "bytes 0-4/100",
      "accept-ranges": "bytes",
    });
    expect(await res.text()).toBe("bytes");
  });

  it("answers 502 when YouTube cannot be reached or the browser went away", async () => {
    youtubeFetch.mockRejectedValue(new DOMException("aborted", "AbortError"));

    expect((await streamFromInvidious(PATH, get(PATH))).status).toBe(502);
  });

  it("asks for the whole file when the browser sends no range", async () => {
    youtubeFetch.mockResolvedValue(new Response("all"));

    await streamFromInvidious(PATH, get(`${PATH}?itag=140`));

    expect(youtubeFetch.mock.calls[0]?.[1]).toMatchObject({ headers: {} });
  });
});

describe("streamFromInvidious: failed ranges", () => {
  it("logs a failed range with its host and status, never the signed query", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    youtubeFetch.mockResolvedValueOnce(new Response(null, { status: 403 }));
    youtubeFetch.mockRejectedValueOnce(new TypeError("fetch failed"));

    await streamFromInvidious(PATH, get(`${PATH}?itag=140&sig=secret`));
    await streamFromInvidious(PATH, get(`${PATH}?itag=140&sig=secret`));

    expect(log.mock.calls).toEqual([
      ["YouTube stream failed", "rr1---sn-ab5l6n7y.googlevideo.com", 403],
      ["YouTube stream failed", "rr1---sn-ab5l6n7y.googlevideo.com", "unreachable"],
    ]);
    log.mockRestore();
  });

  it("logs nothing when the browser cancelled the range (shaka does when seeking)", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const browser = new AbortController();
    browser.abort();
    youtubeFetch.mockRejectedValue(new DOMException("aborted", "AbortError"));

    await streamFromInvidious(
      PATH,
      new Request(`http://localhost/x/${PATH}`, { signal: browser.signal }),
    );

    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });
});

describe("streamFromInvidious: YouTube proxy", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("goes through YOUTUBE_PROXY when it is set, since a stream is signed for that IP", async () => {
    vi.stubEnv("YOUTUBE_PROXY", "http://home-exit:1055");
    vi.resetModules();
    const { streamFromInvidious: viaProxy } = await import("@/features/music/server/stream");
    const { ProxyAgent } = await import("undici");
    youtubeFetch.mockResolvedValue(new Response("all"));

    await viaProxy(PATH, get(PATH));

    expect(youtubeFetch.mock.calls[0]?.[1]).toHaveProperty("dispatcher", expect.any(ProxyAgent));
  });
});
