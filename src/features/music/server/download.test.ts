import { EventEmitter } from "node:events";
import { readdir, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { spawnMock, invidiousMock } = vi.hoisted(() => ({
  spawnMock: vi.fn<(command: string, args: string[]) => unknown>(),
  invidiousMock: vi.fn<(path: string) => Promise<Response>>(),
}));
vi.mock("node:child_process", () => ({ spawn: spawnMock }));
vi.mock("@/features/music/server/invidious", () => ({
  invidious: invidiousMock,
  companionUrl: (path: string) => `http://invidious:3000/companion${path}`,
  getVideo: () => Promise.resolve({ ok: true, video: { title: "Song" } }),
}));

const { downloadInfo, pickDownloads, serveDownload, startDownload } =
  await import("@/features/music/server/download");

const format = (itag: string, type: string, clen: number, qualityLabel?: string) => ({
  itag,
  type,
  clen: String(clen),
  qualityLabel,
  url: `/videoplayback?itag=${itag}`,
});
const AUDIO = format("140", 'audio/mp4; codecs="mp4a.40.2"', 3_000_000);
const OPUS = format("251", 'audio/webm; codecs="opus"', 3_400_000);
const H264_720 = format("136", 'video/mp4; codecs="avc1.4D401F"', 26_000_000, "720p");
const H264_1080 = format("137", 'video/mp4; codecs="avc1.640028"', 80_000_000, "1080p");
const AV1_1080 = format("399", 'video/mp4; codecs="av01.0.08M.08"', 30_000_000, "1080p");
const VP9_4K = format("313", 'video/webm; codecs="vp9"', 358_000_000, "2160p");

describe("pickDownloads", () => {
  it("joins the sharpest H.264 picture with the AAC sound, and offers the sound alone", () => {
    expect(pickDownloads([OPUS, AUDIO, VP9_4K, AV1_1080, H264_720, H264_1080])).toEqual({
      video: { size: 83_000_000, quality: "1080p", urls: [H264_1080.url, AUDIO.url] },
      audio: { size: 3_000_000, urls: [AUDIO.url] },
    });
  });

  it("drops to a lower quality when the sharpest would pass 5 GB", () => {
    const huge = format("137", 'video/mp4; codecs="avc1.640028"', 4_999_000_000, "1080p");

    expect(pickDownloads([AUDIO, huge, H264_720]).video).toEqual({
      size: 29_000_000,
      quality: "720p",
      urls: [H264_720.url, AUDIO.url],
    });
  });

  it("offers nothing that cannot be built under 5 GB, or without AAC sound", () => {
    const longAudio = format("140", 'audio/mp4; codecs="mp4a.40.2"', 5_100_000_000);

    expect(pickDownloads([longAudio, H264_720])).toEqual({ video: null, audio: null });
    expect(pickDownloads([OPUS, H264_720])).toEqual({ video: null, audio: null });
  });

  it("offers the sound alone when no picture has a known size, and takes a picture without a label", () => {
    const unknownSize = { type: 'video/mp4; codecs="avc1.640028"', url: "/videoplayback?x" };
    const unlabelled = { ...H264_720, qualityLabel: undefined };

    expect(pickDownloads([AUDIO, unknownSize]).video).toBeNull();
    expect(pickDownloads([AUDIO, unlabelled]).video?.quality).toBe("");
  });
});

const DIR = join(tmpdir(), "bom-time-downloads");
// ffmpeg stand-in: writes its output file (the last argument), then exits with the code
const ffmpeg = (code: number) => (_command: string, args: string[]) => {
  const process = Object.assign(new EventEmitter(), { stderr: new EventEmitter() });
  setTimeout(() => {
    void writeFile(args.at(-1) ?? "", "built").then(() => {
      process.stderr.emit("data", Buffer.from("ffmpeg says"));
      process.emit("close", code);
    });
  });
  return process;
};
const stateOf = async (id: string) => {
  const info = await downloadInfo(id);
  return [info.video?.state, info.audio?.state];
};

beforeEach(() => {
  vi.clearAllMocks();
  invidiousMock.mockImplementation(() =>
    Promise.resolve(Response.json({ adaptiveFormats: [AUDIO, H264_720] })),
  );
});
afterAll(async () => {
  for (const name of await readdir(DIR)) {
    if (name.startsWith("dl")) await rm(join(DIR, name), { force: true });
  }
});

describe("building a Download", () => {
  it("builds the file once with ffmpeg, then serves it", async () => {
    spawnMock.mockImplementation(ffmpeg(0));
    expect(await downloadInfo("dlReady0001")).toEqual({
      video: { size: 29_000_000, quality: "720p", state: "none" },
      audio: { size: 3_000_000, state: "none" },
    });

    expect(await startDownload("dlReady0001", "video")).toBe("building");
    expect(await startDownload("dlReady0001", "video")).toBe("building");
    await vi.waitFor(async () => {
      expect(await stateOf("dlReady0001")).toEqual(["ready", "none"]);
    });
    expect(await startDownload("dlReady0001", "video")).toBe("ready");

    expect(spawnMock).toHaveBeenCalledTimes(1);
    const args = spawnMock.mock.calls[0]?.[1] ?? [];
    expect(args).toContain(`http://invidious:3000/companion${H264_720.url}`);
    expect(args).toContain(`http://invidious:3000/companion${AUDIO.url}`);
    expect(args.join(" ")).toContain("-map 0:v -map 1:a -c copy");
    const res = await serveDownload(new Request("http://x"), "dlReady0001", "video");
    expect(res.headers.get("content-type")).toBe("video/mp4");
    expect(await res.text()).toBe("built");
  });

  it("deletes files untouched for a day when it builds", async () => {
    spawnMock.mockImplementation(ffmpeg(0));
    const old = join(DIR, "dlOld000001-audio.m4a");
    await writeFile(old, "old");
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 3600 * 1000);
    await utimes(old, twoDaysAgo, twoDaysAgo);

    await startDownload("dlPrune0001", "audio");
    await vi.waitFor(async () => {
      expect(await stateOf("dlPrune0001")).toEqual(["none", "ready"]);
    });
    expect(await readdir(DIR)).not.toContain("dlOld000001-audio.m4a");
  });

  it("reports a build ffmpeg gave up on, and leaves no file behind", async () => {
    spawnMock.mockImplementation(ffmpeg(1));
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(await startDownload("dlFails0001", "audio")).toBe("building");
    await vi.waitFor(async () => {
      expect(await stateOf("dlFails0001")).toEqual(["none", "failed"]);
    });
    expect(logged).toHaveBeenCalledWith(
      "Download failed",
      "dlFails0001",
      "audio",
      new Error("ffmpeg exited with 1: ffmpeg says"),
    );
    expect((await readdir(DIR)).filter((name) => name.startsWith("dlFails"))).toEqual([]);
  });
});

describe("a Download Invidious cannot offer", () => {
  it.each([
    ["is unreachable", () => Promise.reject(new Error("down"))],
    ["refuses the video", () => Promise.resolve(Response.json({ error: "gone" }, { status: 500 }))],
    ["answers no JSON", () => Promise.resolve(new Response("<html>"))],
  ])("offers nothing when Invidious %s", async (_case, answer) => {
    invidiousMock.mockImplementation(answer);

    expect(await downloadInfo("dlNone00001")).toEqual({ video: null, audio: null });
    expect(await startDownload("dlNone00001", "video")).toBe("failed");
    expect(spawnMock).not.toHaveBeenCalled();
  });
});

describe("two requests at once", () => {
  it("starts one build when two requests come at the same moment", async () => {
    spawnMock.mockImplementation(ffmpeg(0));

    expect(
      await Promise.all([
        startDownload("dlTwice0001", "audio"),
        startDownload("dlTwice0001", "audio"),
      ]),
    ).toEqual(["building", "building"]);
    await vi.waitFor(async () => {
      expect(await stateOf("dlTwice0001")).toEqual(["none", "ready"]);
    });
    expect(spawnMock).toHaveBeenCalledTimes(1);
  });
});
