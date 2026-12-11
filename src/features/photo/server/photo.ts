import { createHash } from "node:crypto";

import { z } from "zod";

import type { PhotoOfTheDay, PhotoResult } from "@/features/photo/types/photo";
import { lisbonDay } from "@/lib/day";
import { env } from "@/lib/env";

// Favourite Photos: favourites on the timeline, no videos, nothing archived, locked away or trashed
const FAVOURITE_PHOTOS = {
  isFavorite: { eq: true },
  type: { eq: "IMAGE" },
  visibility: { eq: "timeline" },
  trashedAt: { eq: null },
};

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

// One user's Immich key, with the address it is good for
type ImmichKey = { url: string; key: string };
type FavouritePhoto = { id: string; immichKey: ImmichKey };

/** One ImmichKey per key in the environment; none while Immich's address or the keys are unset. */
const immichKeys = (): ImmichKey[] => {
  const url = env.IMMICH_URL;
  if (!url) return [];
  return (env.IMMICH_API_KEYS ?? "")
    .split(",")
    .map((key) => key.trim())
    .filter(Boolean)
    .map((key) => ({ url, key }));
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
 * Every Favourite Photo the key sees, page by page; null when Immich does not answer or refuses
 * the key, which the server log names, as it is the owner's to fix.
 */
const favouritePhotosOf = async (immichKey: ImmichKey): Promise<FavouritePhoto[] | null> => {
  const found: FavouritePhoto[] = [];
  let cursor: string | null | undefined;
  do {
    const body = { filter: FAVOURITE_PHOTOS, size: 1000, ...(cursor ? { cursor } : {}) };
    const res = await immich(immichKey, "search/metadata", {
      method: "POST",
      body: JSON.stringify(body),
    });
    const page = pageSchema.safeParse(await json(res));
    if (!page.success) {
      // The status only: the key stays out of the log
      console.error("Immich favourites failed", res?.status ?? "unreachable");
      return null;
    }
    found.push(...page.data.assets.items.map(({ id }) => ({ id, immichKey })));
    cursor = page.data.assets.nextCursor;
  } while (cursor);
  return found;
};

// Each key's last Favourite Photos found, kept while Immich does not answer for that key
const lastFound = new Map<string, FavouritePhoto[]>();
// shortcut: kept in this one process's memory, so a restart searches anew; enough for one server
let favouritePhotos: FavouritePhoto[] | null = null;
let searching: Promise<FavouritePhoto[]> | null = null;

/**
 * Searches both users' Favourite Photos, one search at a time; a photo both keys see stays with
 * the first. Until any key gets an answer there is no list to keep.
 */
const searchFavouritePhotos = () =>
  (searching ??= Promise.all(
    immichKeys().map(async (immichKey) => {
      const found = await favouritePhotosOf(immichKey);
      if (found) lastFound.set(immichKey.key, found);
      return lastFound.get(immichKey.key) ?? [];
    }),
  )
    .then((lists) => (lastFound.size ? (favouritePhotos = lists.flat()) : []))
    .finally(() => {
      searching = null;
    }));

/** The last Favourite Photos found, waiting only when there are none yet. */
const lastFavouritePhotos = async () => favouritePhotos ?? (await searchFavouritePhotos());

// Where a photo ranks on the day: the same for both users and across restarts, and a photo
// leaving or joining the favourites moves the pick only if it was, or now is, the highest
const rank = (day: string, id: string) => createHash("sha256").update(`${day}/${id}`).digest("hex");

/** The day's photo among both users' Favourite Photos; null if there is none. */
const pick = async (day: string) => {
  let best: (FavouritePhoto & { rank: string }) | null = null;
  const fresh = searchFavouritePhotos();
  // The last list at once, with a new search behind it for the next visit
  for (const photo of favouritePhotos ?? (await fresh)) {
    const ranked = { ...photo, rank: rank(day, photo.id) };
    if (!best || ranked.rank > best.rank) best = ranked;
  }
  return best;
};

/** Where and when the photo was taken; null when Immich does not answer. */
const captionOf = async ({ id, immichKey }: FavouritePhoto): Promise<PhotoOfTheDay | null> => {
  const asset = assetSchema.safeParse(await json(await immich(immichKey, `assets/${id}`)));
  if (!asset.success) return null;
  const { city, country } = asset.data.exifInfo ?? {};
  const place = [city, country].filter(Boolean).join(", ");
  return { id, place: place || null, takenAt: asset.data.localDateTime ?? null };
};

// The day's photo with its caption, asked Immich for once per photo; it also stands when Immich
// stops answering later that day, as the phone that showed it keeps its picture
let remembered: { day: string; photo: PhotoOfTheDay } | null = null;

/** Whether Immich and at least one key are set; without them Home has no Photo of the Day. */
export const photoConfigured = () => immichKeys().length > 0;

/** The Photo of the Day for the Lisbon day, today's unless told (docs/adr/0030). */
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

/** A Favourite Photo's picture in Immich's preview size; null for any other photo or none. */
export const getPhotoImage = async (id: string) => {
  const photo = (await lastFavouritePhotos()).find((favourite) => favourite.id === id);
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
