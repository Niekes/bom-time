import { spawn } from "node:child_process";
import { createReadStream } from "node:fs";
import { mkdir, readdir, rename, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { Readable } from "node:stream";

import { z } from "zod";

import type { DownloadKind } from "@/features/music/api/download-input";
import { companionUrl, getVideo, invidious } from "@/features/music/server/invidious";
import type { DownloadInfo, DownloadState } from "@/features/music/types/download";

/** The largest Download Bom Time builds (the spec: 5 GB each). */
const MAX_BYTES = 5_000_000_000;
// A built file waits this long for the user to save it (or save it again), then goes
const KEEP_MS = 24 * 3600 * 1000;
const DIR = join(tmpdir(), "bom-time-downloads");

const formatsSchema = z.object({
  adaptiveFormats: z.array(
    z.object({
      type: z.string(),
      clen: z.string().optional(),
      qualityLabel: z.string().optional(),
      // Only the companion's stream path, so ffmpeg never opens anything else
      url: z.string().regex(/^\/videoplayback\?/),
    }),
  ),
});

type Format = z.infer<typeof formatsSchema>["adaptiveFormats"][number];
type Choice = { size: number; urls: string[] };

const size = (format: Format) => Number(format.clen ?? 0);
// Biggest first: within one codec the bigger stream is the sharper one
const bySize = (formats: Format[], type: string) =>
  formats
    .filter((f) => f.type.startsWith(type) && size(f) > 0)
    .toSorted((a, b) => size(b) - size(a));

/**
 * The streams of each Download: the best AAC sound alone, and the sharpest H.264 picture that
 * fits under 5 GB together with it. Those two give an .mp4/.m4a that plays on every phone.
 */
export const pickDownloads = (formats: Format[]) => {
  const sound = bySize(formats, 'audio/mp4; codecs="mp4a')[0];
  if (!sound || size(sound) > MAX_BYTES) return { video: null, audio: null };
  const picture = bySize(formats, 'video/mp4; codecs="avc1').find(
    (f) => size(f) + size(sound) <= MAX_BYTES,
  );
  return {
    video: picture
      ? {
          size: size(picture) + size(sound),
          quality: picture.qualityLabel ?? "",
          urls: [picture.url, sound.url],
        }
      : null,
    audio: { size: size(sound), urls: [sound.url] },
  };
};

const optionsOf = async (id: string) => {
  // Stream URLs expire after hours; ten minutes keeps polling off Invidious
  const res = await invidious(`api/v1/videos/${id}?local=true&fields=adaptiveFormats`, {
    next: { revalidate: 600 },
  }).catch(() => null);
  const parsed = formatsSchema.safeParse(res?.ok ? await res.json().catch(() => null) : null);
  return parsed.success ? pickDownloads(parsed.data.adaptiveFormats) : { video: null, audio: null };
};

const EXTENSION = { video: "mp4", audio: "m4a" } as const;
// basename: whatever the name, the path stays inside DIR
const inDir = (name: string) => join(DIR, basename(name));
const fileOf = (id: string, kind: DownloadKind) => inDir(`${id}-${kind}.${EXTENSION[kind]}`);

// On globalThis: Next.js may load this module once per route bundle, and both routes must see one map.
// shortcut: kept in memory, so a restart forgets a build in progress (its .part is pruned later); fine for one server
const store = globalThis as { downloadJobs?: Map<string, "building" | "failed"> };
const jobs = (store.downloadJobs ??= new Map());

const stateOf = async (file: string): Promise<DownloadState> =>
  jobs.get(file) ??
  (await stat(file).then(
    () => "ready" as const,
    () => "none" as const,
  ));

/** What each Download of the video would be, and how far it is; null when it cannot be built. */
export const downloadInfo = async (id: string): Promise<DownloadInfo> => {
  const options = await optionsOf(id);
  return {
    video: options.video && {
      size: options.video.size,
      quality: options.video.quality,
      state: await stateOf(fileOf(id, "video")),
    },
    audio: options.audio && {
      size: options.audio.size,
      state: await stateOf(fileOf(id, "audio")),
    },
  };
};

const run = (args: string[]) =>
  new Promise<void>((resolve, reject) => {
    const ffmpeg = spawn("ffmpeg", args, { stdio: ["ignore", "ignore", "pipe"] });
    let errors = "";
    ffmpeg.stderr.on("data", (chunk: Buffer) => {
      errors = (errors + chunk.toString()).slice(-1000);
    });
    ffmpeg.on("error", reject);
    ffmpeg.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited with ${String(code)}: ${errors}`));
    });
  });

// Deletes files untouched for a day: built ones, and the .part of a build a restart cut off
// (a .part being written is touched all the time)
const prune = async () => {
  const cutoff = Date.now() - KEEP_MS;
  for (const name of await readdir(DIR)) {
    const file = inDir(name);
    // shortcut: two builds starting at once can race to delete the same old file, and the loser's stat throws, failing that build (the user taps again); serialize prune if it ever shows
    if ((await stat(file)).mtimeMs < cutoff) await rm(file, { force: true });
  }
};

const build = async ({ urls }: Choice, file: string) => {
  await mkdir(DIR, { recursive: true });
  await prune();
  const part = `${file}.part`;
  const inputs = urls.flatMap((url) => [
    "-protocol_whitelist",
    "http,https,tcp,tls",
    "-rw_timeout",
    "30000000",
    "-i",
    companionUrl(url),
  ]);
  const maps = urls.length > 1 ? ["-map", "0:v", "-map", "1:a"] : [];
  try {
    // Copies the streams into one file, no re-encoding; faststart lets it play while saving
    await run([
      "-nostdin",
      "-loglevel",
      "error",
      ...inputs,
      ...maps,
      "-c",
      "copy",
      "-movflags",
      "+faststart",
      "-f",
      "mp4",
      "-y",
      part,
    ]);
    await rename(part, file);
  } catch (error) {
    await rm(part, { force: true });
    throw error;
  }
};

/** Starts building the Download on the server unless it is ready or underway; returns its state. */
export const startDownload = async (id: string, kind: DownloadKind): Promise<DownloadState> => {
  const file = fileOf(id, kind);
  if (jobs.get(file) === "building") return "building";
  // Claimed before any await, so a second request at the same moment cannot start a second ffmpeg
  jobs.set(file, "building");
  if (
    await stat(file).then(
      () => true,
      () => false,
    )
  ) {
    jobs.delete(file);
    return "ready";
  }
  const choice = (await optionsOf(id))[kind];
  if (!choice) {
    jobs.set(file, "failed");
    return "failed";
  }
  build(choice, file).then(
    () => jobs.delete(file),
    (error: unknown) => {
      jobs.set(file, "failed");
      // A background job: no request is left to carry the error to instrumentation
      console.error("Download failed", id, kind, error);
    },
  );
  return "building";
};

/**
 * The bytes the request asks for: a [start, end] pair, null for the whole file (no Range, or
 * one this server does not split, like several ranges), or "unsatisfiable".
 */
const byteRange = (header: string | null, total: number) => {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header ?? "");
  if (!match || (!match[1] && !match[2])) return null;
  const [, from, to] = match;
  const start = from ? Number(from) : Math.max(0, total - Number(to));
  const end = from && to ? Math.min(Number(to), total - 1) : total - 1;
  return start <= end ? ([start, end] as const) : "unsatisfiable";
};

// RFC 5987: the title as UTF-8 for current browsers, an ASCII copy for the rest
const disposition = (title: string, kind: DownloadKind) => {
  // Short: Safari on iOS 18 left downloads with long names unfinished
  // By characters, not UTF-16 units: half an emoji would make encodeURIComponent throw
  const name = `${Array.from(title).slice(0, 50).join("").trim()}.${EXTENSION[kind]}`;
  const ascii = name.normalize("NFKD").replace(/[^\x20-\x7e]|["\\]/g, "");
  const utf8 = encodeURIComponent(name).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16)}`,
  );
  return `attachment; filename="${ascii}"; filename*=UTF-8''${utf8}`;
};

/**
 * Serves a built Download as a file to save, with Range, If-Range and a strong ETag, so a phone
 * can resume after losing the connection. 404 until it is built.
 */
export const serveDownload = async (request: Request, id: string, kind: DownloadKind) => {
  const file = fileOf(id, kind);
  // Not there while building: ffmpeg writes a .part and renames it when done
  const info = await stat(file).catch(() => null);
  if (!info) return Response.json({ error: "Not built" }, { status: 404 });

  const etag = `"${String(info.size)}-${String(Math.floor(info.mtimeMs))}"`;
  const ifRange = request.headers.get("if-range");
  const range =
    !ifRange || ifRange === etag ? byteRange(request.headers.get("range"), info.size) : null;
  if (range === "unsatisfiable") {
    return new Response(null, {
      status: 416,
      headers: { "content-range": `bytes */${String(info.size)}` },
    });
  }
  const [start, end] = range ?? [0, info.size - 1];
  const video = await getVideo(id);
  const title = video.ok ? video.video.title : id;
  const headers = new Headers({
    "content-type": kind === "video" ? "video/mp4" : "audio/mp4",
    "content-length": String(end - start + 1),
    "content-disposition": disposition(title, kind),
    "accept-ranges": "bytes",
    etag,
    "cache-control": "private, no-store",
  });
  if (range)
    headers.set("content-range", `bytes ${String(start)}-${String(end)}/${String(info.size)}`);
  const body = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
  return new Response(body, { status: range ? 206 : 200, headers });
};
