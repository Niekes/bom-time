// Start Time per hop (docs/perf/streaming-baseline.md), run inside the app container on the
// prod host, since Invidious and the companion are not reachable from outside:
//   docker cp scripts/bench-start-time.mjs <app>:/tmp/bench.mjs
//   docker exec -it <app> sh -c 'printf "Cookie: "; read -r BOM_COOKIE; BOM_COOKIE="$BOM_COOKIE" node /tmp/bench.mjs samba 10'
// BOM_COOKIE is the session cookie (__Secure-better-auth.session_token=…), typed at the prompt.
// Pass 1 is cold (fresh search results), pass 2 warm (same videos again).
// The YouTube hop runs in a child Node with NODE_USE_ENV_PROXY, through home-exit and direct.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";

const INV = process.env.INVIDIOUS_URL ?? "http://invidious:3000";
const SB = process.env.SPONSORBLOCK_URL ?? "https://sponsor.ajay.app";
const APP = process.env.APP_URL ?? "http://localhost:3000";
const EXIT = process.env.EXIT_PROXY ?? "http://home-exit:1055";
const cookie = process.env.BOM_COOKIE;
const RANGE = "bytes=0-262143"; // ~first segment of an opus/m4a audio track

// Only the hosts the bench measures: Invidious, SponsorBlock, the app and YouTube's video servers
const HOSTS = new Set([INV, SB, APP].map((url) => new URL(url).host));
const allowed = (url) => {
  const { host, hostname } = new URL(url);
  if (!HOSTS.has(host) && !hostname.endsWith(".googlevideo.com")) {
    throw new Error(`not a host the bench measures: ${host}`);
  }
  return url;
};

// Child mode: time one GET of argv[3] (with Range), print JSON, exit
if (process.argv[2] === "--yt") {
  const t0 = performance.now();
  try {
    const res = await fetch(allowed(process.argv[3]), { headers: { range: RANGE } });
    const ttfb = performance.now() - t0;
    const bytes = (await res.arrayBuffer()).byteLength;
    console.log(JSON.stringify({ status: res.status, ttfb, total: performance.now() - t0, bytes }));
  } catch (e) {
    console.log(
      JSON.stringify({
        status: 0,
        ttfb: performance.now() - t0,
        total: performance.now() - t0,
        error: String(e.cause ?? e),
      }),
    );
  }
  process.exit(0);
}

if (!cookie)
  throw new Error("BOM_COOKIE is missing (copy the Cookie header of a signed-in request)");
const query = process.argv[2] ?? "samba";
const count = Number(process.argv[3] ?? 10);

const time = async (url, init = {}) => {
  const t0 = performance.now();
  const res = await fetch(allowed(url), init);
  const ttfb = performance.now() - t0;
  const body = Buffer.from(await res.arrayBuffer());
  return { status: res.status, ttfb, total: performance.now() - t0, body };
};
const asApp = { headers: { cookie } };

// A whole file in 8 MB pieces, one after another, as the player pulls it (ADR 0028): the first
// piece's first byte, the time until the last piece is in, and every piece's status
const PIECE = 8_000_000;
const timeWhole = async (url, size) => {
  const t0 = performance.now();
  const pieces = [];
  for (let from = 0; from < size; from += PIECE) {
    const range = `bytes=${String(from)}-${String(Math.min(size, from + PIECE) - 1)}`;
    pieces.push(await time(url, { headers: { cookie, range } }));
  }
  const status = [...new Set(pieces.map((piece) => piece.status))].join("/");
  return { status, ttfb: pieces[0].ttfb, total: performance.now() - t0, body: Buffer.alloc(0) };
};

// The first audio track's file address in a manifest, or null
const audioOf = (xml) => {
  const match = /mimeType="audio\/[^"]*"[\s\S]*?<BaseURL>([^<]+)<\/BaseURL>/.exec(xml);
  return match ? match[1].replaceAll("&amp;", "&") : null;
};

const yt = (url, viaExit) => {
  const proxy = viaExit ? { NODE_USE_ENV_PROXY: "1", HTTPS_PROXY: EXIT, HTTP_PROXY: EXIT } : {};
  const out = spawnSync(process.execPath, [import.meta.filename, "--yt", url], {
    env: { ...process.env, ...proxy },
    encoding: "utf8",
    timeout: 30_000,
  });
  try {
    return JSON.parse(out.stdout);
  } catch {
    return { status: 0, ttfb: NaN, total: NaN, error: out.stderr.slice(0, 200) };
  }
};

const benchOne = async (id) => {
  const r = {};
  const fields =
    "videoId,title,description,author,authorId,authorThumbnails,lengthSeconds,published,viewCount";
  const [meta, sb, playing] = await Promise.all([
    time(`${INV}/api/v1/videos/${id}?fields=${fields}`),
    time(
      `${SB}/api/skipSegments/${createHash("sha256").update(id).digest("hex").slice(0, 4)}?categories=["sponsor"]`,
    ),
    time(`${APP}/api/music/playing/${id}`, asApp),
  ]);
  Object.assign(r, { invVideo: meta, sponsorblock: sb, appPlaying: playing });

  // The sound the app names (ADR 0027), then all of it through the stream route: the player
  // waits for the whole file before the first sound (ADR 0028)
  r.appSound = await time(`${APP}/api/music/download/${id}`, asApp);
  const { audio } = JSON.parse(r.appSound.body.toString());
  if (audio) r.appWhole = await timeWhole(`${APP}${audio.url}`, audio.size);

  // Unproxied manifest: googlevideo URLs, signed for the IP the companion uses (the home exit)
  const direct = await time(`${INV}/api/manifest/dash/id/${id}`);
  const ytUrl = audioOf(direct.body.toString());
  if (ytUrl?.startsWith("http")) {
    r.ytViaExit = yt(ytUrl, true);
    r.ytDirect = yt(ytUrl, false);
  }
  return r;
};

const p = (xs, q) => {
  const s = xs.filter(Number.isFinite).sort((a, b) => a - b);
  return s.length ? Math.round(s[Math.min(s.length - 1, Math.floor(q * s.length))]) : "-";
};
const report = (label, runs) => {
  console.log(`\n== ${label} (${runs.length} videos) ==`);
  console.log("hop".padEnd(16), "ttfb p50", "ttfb max", "total p50", "total max", "statuses");
  for (const hop of Object.keys(runs.find((r) => r.appWhole) ?? runs[0])) {
    const xs = runs.map((r) => r[hop]).filter(Boolean);
    const statuses = [...new Set(xs.map((x) => x.status))].join(",");
    console.log(
      hop.padEnd(16),
      String(
        p(
          xs.map((x) => x.ttfb),
          0.5,
        ),
      ).padStart(8),
      String(
        p(
          xs.map((x) => x.ttfb),
          1,
        ),
      ).padStart(8),
      String(
        p(
          xs.map((x) => x.total),
          0.5,
        ),
      ).padStart(9),
      String(
        p(
          xs.map((x) => x.total),
          1,
        ),
      ).padStart(9),
      statuses,
    );
  }
};

const search = await time(`${INV}/api/v1/search?q=${encodeURIComponent(query)}&type=video`);
const ids = JSON.parse(search.body.toString())
  .map((v) => v.videoId)
  .filter(Boolean)
  .slice(0, count);
console.log(`node ${process.version}, ${ids.length} videos for "${query}": ${ids.join(" ")}`);

for (const label of ["cold", "warm"]) {
  const runs = [];
  for (const id of ids) {
    try {
      runs.push(await benchOne(id));
    } catch (e) {
      console.log(`${id}: ${String(e)}`);
    }
  }
  report(label, runs);
}
