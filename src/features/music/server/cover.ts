import { eq } from "drizzle-orm";
import { z } from "zod";

import { getSong, type Song } from "@/features/music/server/playing";
import { db } from "@/lib/db/drizzle";
import { covers } from "@/lib/db/schema";

// docs/adr/0022: a contact would tell MusicBrainz who runs the app
const HEADERS = { "user-agent": "BomTime/1.0" };
const RETRY_MISS_MS = 30 * 24 * 60 * 60 * 1000;

// The one fetch to a Cover source: iTunes and MusicBrainz searches go to fixed hosts, and the
// artwork addresses stored are only on mzstatic.com or coverartarchive.org (checked before storing)
const ask = (url: string, method: "GET" | "HEAD" = "GET", ms = 3000) =>
  fetch(url, {
    method,
    headers: HEADERS,
    cache: "no-store",
    signal: AbortSignal.timeout(ms),
  }).catch(() => null);

// Only a clean answer counts: a source that fails, blocks us, times out or answers garbage throws,
// so nothing is stored and the next play asks again
const getJson = async (url: string) => {
  const res = await ask(url);
  if (!res?.ok) throw new Error(`${url} is down`);
  return (await res.json()) as unknown;
};

/** Whether the Cover Art Archive has the image; 404 is a clean "no". */
const exists = async (url: string) => {
  const res = await ask(url, "HEAD");
  if (res?.status === 404) return false;
  if (!res?.ok) throw new Error(`${url} is down`);
  return true;
};

/** Lower case, no accents, no "(…)", "[…]" or "feat. …", only letters and digits. */
export const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, " ")
    .replace(/\s(?:feat|ft|featuring)\b.*$/, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

// "A & B", "A, B" or "A feat. B": the first artist is the one both sides name first
const firstArtist = (artist: string) => normalize(artist.replace(/(?:,|&|\sfeat|\sft\b).*$/, ""));

/** Whether a source's artist and title are the song's, after normalising both. */
export const sameSong = (song: Song, artist: string, title: string) =>
  normalize(title) === normalize(song.song) &&
  (normalize(artist) === normalize(song.artist) ||
    firstArtist(artist) === firstArtist(song.artist));

const itunesSchema = z.object({
  results: z.array(
    z.object({
      artistName: z.string(),
      trackName: z.string(),
      collectionName: z.string().default(""),
      artworkUrl100: z.string().default(""),
    }),
  ),
});

// Apple serves artwork only from mzstatic.com; anything else is not fetched (the server would)
const MZSTATIC = /^https:\/\/is\d+-ssl\.mzstatic\.com\/.+\/100x100bb\.jpg$/;

const fromItunes = async (song: Song) => {
  const query = new URLSearchParams({
    term: `${song.artist} ${song.song}`,
    entity: "song",
    limit: "10",
  });
  const body = itunesSchema.parse(await getJson(`https://itunes.apple.com/search?${query}`));
  const matches = body.results.filter(
    (r) => sameSong(song, r.artistName, r.trackName) && MZSTATIC.test(r.artworkUrl100),
  );
  const best =
    matches.find((r) => normalize(r.collectionName) === normalize(song.album)) ?? matches.at(0);
  return best ? best.artworkUrl100.replace(/100x100bb\.jpg$/, "600x600bb.jpg") : null;
};

const musicbrainzSchema = z.object({
  recordings: z.array(
    z.object({
      title: z.string(),
      "artist-credit": z.array(z.object({ name: z.string(), joinphrase: z.string().default("") })),
      releases: z
        .array(z.object({ title: z.string(), "release-group": z.object({ id: z.uuid() }) }))
        .default([]),
    }),
  ),
});

// Lucene: quote the phrase, escaping what would end it
const phrase = (text: string) => `"${text.replace(/[\\"]/g, "\\$&")}"`;

const fromMusicbrainz = async (song: Song) => {
  const query = new URLSearchParams({
    query: `recording:${phrase(song.song)} AND artist:${phrase(song.artist)}`,
    fmt: "json",
    limit: "5",
  });
  const body = musicbrainzSchema.parse(
    await getJson(`https://musicbrainz.org/ws/2/recording?${query}`),
  );
  const releases = body.recordings
    .filter((r) =>
      sameSong(song, r["artist-credit"].map((c) => c.name + c.joinphrase).join(""), r.title),
    )
    .flatMap((r) => r.releases);
  const best = releases.find((r) => normalize(r.title) === normalize(song.album)) ?? releases.at(0);
  if (!best) return null;
  const url = `https://coverartarchive.org/release-group/${best["release-group"].id}/front-500`;
  return (await exists(url)) ? url : null;
};

/** iTunes first, then MusicBrainz with the Cover Art Archive (docs/adr/0022). */
export const findCover = async (videoId: string) => {
  const song = await getSong(videoId);
  if (!song) return null;
  return (await fromItunes(song)) ?? (await fromMusicbrainz(song));
};

const lookUp = async (videoId: string, now: Date) => {
  const [stored] = await db.select().from(covers).where(eq(covers.videoId, videoId));
  if (stored && (stored.url || now.getTime() - stored.updatedAt.getTime() < RETRY_MISS_MS)) {
    return stored.url;
  }
  const url = await findCover(videoId).catch(() => undefined);
  if (url === undefined) return null;
  await db
    .insert(covers)
    .values({ videoId, url })
    .onConflictDoUpdate({ target: covers.videoId, set: { url, updatedAt: now } });
  return url;
};

// The Mini Bar and the Playing View ask at once on a first play: one lookup serves both.
// shortcut: per process and no 1-a-second pace for MusicBrainz, fine for two users; share it if the app scales out
const pending = new Map<string, Promise<string | null>>();

/** The address of the video's Cover, or null to show its thumbnail. */
export const getCover = (videoId: string, now = new Date()) => {
  const running = pending.get(videoId);
  if (running) return running;
  const lookup = lookUp(videoId, now).finally(() => pending.delete(videoId));
  pending.set(videoId, lookup);
  return lookup;
};

/**
 * The video's Cover image, passed through the app so no source sees the phone (ADR 0006), or 404
 * to show the thumbnail. A Cover never changes, so the phone keeps it for a year.
 */
export const coverImage = async (videoId: string) => {
  const url = await getCover(videoId);
  const res = url ? await ask(url, "GET", 5000) : null;
  if (!res?.ok) return new Response(null, { status: 404 });
  // Both sources serve JPEG (600x600bb.jpg, front-500)
  return new Response(res.body, {
    headers: {
      "content-type": "image/jpeg",
      "cache-control": "private, max-age=31536000, immutable",
    },
  });
};
