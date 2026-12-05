import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

// Set before the module loads, so the real env module reads it
vi.stubEnv("INVIDIOUS_URL", "http://invidious:3000");

const { companionUrl, getVideo } = await import("@/features/music/server/invidious");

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
