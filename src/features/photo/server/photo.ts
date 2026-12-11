import { createHash } from "node:crypto";

import { z } from "zod";

import type { PhotoOfTheDay, PhotoResult } from "@/features/photo/types/photo";
import { lisbonDay } from "@/lib/day";
import { env } from "@/lib/env";

// The Photo Album's photos: archived ones too, no videos, nothing trashed (an API key never sees
// what is locked away)
const inAlbum = (album: string) => ({
  albumIds: { any: [album] },
  type: { eq: "IMAGE" },
  visibility: { in: ["timeline", "archive"] },
  trashedAt: { eq: null },
});

const pageSchema = z.object({
  assets: z.object({
    items: z.array(z.object({ id: z.string() })),
    nextCursor: z.string().nullish(),
  }),
});

const assetSchema = z.object({
  localDateTime: z.string().nullish(),
  exifInfo: z.object({ city: z.string().nullish(), country: z.string().nullish() }).nullish(),
});

// One user's Immich key, with the address it is good for and the Photo Album it looks in
type ImmichKey = { url: string; key: string; album: string };
type AlbumPhoto = { id: string; immichKey: ImmichKey };

/** One ImmichKey per key in the environment; none while Immich's address, the keys or the album are unset. */
const immichKeys = (): ImmichKey[] => {
  const { IMMICH_URL: url, IMMICH_ALBUM_ID: album } = env;
  if (!url || !album) return [];
  return (env.IMMICH_API_KEYS ?? "")
    .split(",")
    .map((key) => key.trim())
    .filter(Boolean)
    .map((key) => ({ url, key, album }));
};

// The one fetch to Immich: its address comes from the environment, only the path varies
const immich = ({ url, key }: ImmichKey, path: string, init: RequestInit = {}) =>
  fetch(`${url}/api/${path}`, {
    ...init,
    headers: { "x-api-key": key, "content-type": "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);

const json = async (res: Response | null): Promise<unknown> =>
  res?.ok ? res.json().catch(() => null) : null;

/**
 * Every photo of the Photo Album the key sees, page by page; null when Immich does not answer or refuses
 * the key, which the server log names, as it is the owner's to fix.
 */
const albumPhotosOf = async (immichKey: ImmichKey): Promise<AlbumPhoto[] | null> => {
  const found: AlbumPhoto[] = [];
  let cursor: string | null | undefined;
  do {
    const body = { filter: inAlbum(immichKey.album), size: 1000, ...(cursor ? { cursor } : {}) };
    const res = await immich(immichKey, "search/metadata", {
      method: "POST",
      body: JSON.stringify(body),
    });
    const page = pageSchema.safeParse(await json(res));
    if (!page.success) {
      // The status only: the key stays out of the log
      console.error("Immich album failed", res?.status ?? "unreachable");
      return null;
    }
    found.push(...page.data.assets.items.map(({ id }) => ({ id, immichKey })));
    cursor = page.data.assets.nextCursor;
  } while (cursor);
  return found;
};

// Each key's last Photo Album's photos found, kept while Immich does not answer for that key
const lastFound = new Map<string, AlbumPhoto[]>();
// shortcut: kept in this one process's memory, so a restart searches anew; enough for one server
let albumPhotosFound: AlbumPhoto[] | null = null;
let searching: Promise<AlbumPhoto[]> | null = null;

/**
 * Searches the Photo Album with both keys, one search at a time; a photo both keys see stays with
 * the first. Until any key gets an answer there is no list to keep.
 */
const searchAlbumPhotos = () =>
  (searching ??= Promise.all(
    immichKeys().map(async (immichKey) => {
      const found = await albumPhotosOf(immichKey);
      if (found) lastFound.set(immichKey.key, found);
      return lastFound.get(immichKey.key) ?? [];
    }),
  )
    .then((lists) => (lastFound.size ? (albumPhotosFound = lists.flat()) : []))
    .finally(() => {
      searching = null;
    }));

/** The last Photo Album's photos found, waiting only when there are none yet. */
const lastAlbumPhotos = async () => albumPhotosFound ?? (await searchAlbumPhotos());

// Where a photo ranks on the day: the same for both users and across restarts, and a photo
// leaving or joining the Photo Album moves the pick only if it was, or now is, the highest
const rank = (day: string, id: string) => createHash("sha256").update(`${day}/${id}`).digest("hex");

/** The day's photo among both users' Photo Album's photos; null if there is none. */
const pick = async (day: string) => {
  let best: (AlbumPhoto & { rank: string }) | null = null;
  const fresh = searchAlbumPhotos();
  // The last list at once, with a new search behind it for the next visit
  for (const photo of albumPhotosFound ?? (await fresh)) {
    const ranked = { ...photo, rank: rank(day, photo.id) };
    if (!best || ranked.rank > best.rank) best = ranked;
  }
  return best;
};

/** Where and when the photo was taken; null when Immich does not answer. */
const captionOf = async ({ id, immichKey }: AlbumPhoto): Promise<PhotoOfTheDay | null> => {
  const asset = assetSchema.safeParse(await json(await immich(immichKey, `assets/${id}`)));
  if (!asset.success) return null;
  const { city, country } = asset.data.exifInfo ?? {};
  const place = [city, country].filter(Boolean).join(", ");
  return { id, place: place || null, takenAt: asset.data.localDateTime ?? null };
};

// The day's photo with its caption, asked Immich for once per photo; it also stands when Immich
// stops answering later that day, as the phone that showed it keeps its picture
let remembered: { day: string; photo: PhotoOfTheDay } | null = null;

/** Whether Immich, at least one key and the Photo Album are set; without them Home has no Photo of the Day. */
export const photoConfigured = () => immichKeys().length > 0;

/** The Photo of the Day for the Lisbon day, today's unless told (docs/adr/0030, 0034). */
export const getPhotoOfTheDay = async (day = lisbonDay()): Promise<PhotoResult> => {
  const chosen = await pick(day);
  if (!chosen) return { ok: false };
  if (remembered?.day === day && remembered.photo.id === chosen.id) {
    return { ok: true, photo: remembered.photo };
  }
  const photo = await captionOf(chosen);
  if (!photo) return { ok: false };
  remembered = { day, photo };
  return { ok: true, photo };
};

/** A Photo Album photo's picture in Immich's preview size; null for any other photo or none. */
export const getPhotoImage = async (id: string) => {
  const photo = (await lastAlbumPhotos()).find((photo) => photo.id === id);
  if (!photo) return null;
  const res = await immich(photo.immichKey, `assets/${id}/thumbnail?size=preview`);
  if (!res?.ok) return null;
  return new Response(res.body, {
    headers: {
      "content-type": res.headers.get("content-type") ?? "image/jpeg",
      "cache-control": "private, max-age=86400",
    },
  });
};
