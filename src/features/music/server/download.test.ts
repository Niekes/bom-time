import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { invidiousMock } = vi.hoisted(() => ({
  invidiousMock: vi.fn<(path: string, init?: RequestInit) => Promise<Response>>(),
}));
vi.mock(import("@/features/music/server/invidious"), async (original) => ({
  ...(await original()),
  invidious: invidiousMock,
}));

const { downloadInfo } = await import("@/features/music/server/download");

const ID = "dQw4w9WgXcQ";
const format = (itag: string, type: string, clen: number, host = "rr1---sn-a.googlevideo.com") => ({
  itag,
  type,
  clen: String(clen),
  url: `https://${host}/videoplayback?itag=${itag}&clen=${String(clen)}`,
});
const AAC = format("140", 'audio/mp4; codecs="mp4a.40.2"', 3_000_000);
const SMALL_AAC = format("139", 'audio/mp4; codecs="mp4a.40.5"', 1_200_000);
const OPUS = format("251", 'audio/webm; codecs="opus"', 3_400_000);
const H264 = format("136", 'video/mp4; codecs="avc1.4D401F"', 26_000_000);
const answer = (adaptiveFormats: unknown[]) =>
  invidiousMock.mockResolvedValueOnce(Response.json({ adaptiveFormats }));

beforeEach(() => {
  invidiousMock.mockReset();
});

describe("downloadInfo", () => {
  it("names the biggest AAC sound stream, on the app's stream route", async () => {
    answer([OPUS, SMALL_AAC, H264, AAC]);

    expect(await downloadInfo(ID)).toEqual({
      audio: {
        size: 3_000_000,
        url: "/api/music/stream/googlevideo/rr1---sn-a.googlevideo.com/videoplayback?itag=140&clen=3000000",
      },
    });
    expect(invidiousMock.mock.calls[0]?.[0]).toBe(`api/v1/videos/${ID}?fields=adaptiveFormats`);
  });

  it("names none without AAC sound of a known size, off YouTube's video servers, or for a video YouTube refuses", async () => {
    answer([OPUS, H264]);
    expect(await downloadInfo(ID)).toEqual({ audio: null });

    answer([{ ...AAC, clen: undefined }]);
    expect(await downloadInfo(ID)).toEqual({ audio: null });

    answer([format("140", 'audio/mp4; codecs="mp4a.40.2"', 3_000_000, "example.com")]);
    expect(await downloadInfo(ID)).toEqual({ audio: null });

    invidiousMock.mockResolvedValueOnce(
      Response.json({ error: "This video is unavailable" }, { status: 500 }),
    );
    expect(await downloadInfo(ID)).toEqual({ audio: null });

    invidiousMock.mockResolvedValueOnce(new Response("<html>"));
    expect(await downloadInfo(ID)).toEqual({ audio: null });
  });

  it("answers null when Invidious or its companion fails, so the copy is tried again later", async () => {
    invidiousMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
    expect(await downloadInfo(ID)).toBeNull();

    invidiousMock.mockResolvedValueOnce(
      Response.json(
        { error: "Error while communicating with Invidious companion" },
        { status: 500 },
      ),
    );
    expect(await downloadInfo(ID)).toBeNull();

    invidiousMock.mockRejectedValueOnce(new TypeError("unreachable"));
    expect(await downloadInfo(ID)).toBeNull();
  });
});
