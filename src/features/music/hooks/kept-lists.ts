"use client";

import { useEventListener, useMount } from "ahooks";
import { useSyncExternalStore } from "react";

import { ROUTES } from "@/const/routes";
import { playingCopy, readKeptLists, writeKeptLists } from "@/features/music/api/kept-list-store";
import { fetchSaved, fetchWholePlaylist } from "@/features/music/api/saved-entries";
import { SAVED_VIDEOS_LIMIT, SAVED_VIDEOS_LIST } from "@/features/music/api/saved-videos-input";
import {
  keepAllLocally,
  removeAllLocalCopies,
  removeCopiesOf,
} from "@/features/music/hooks/use-local-copies";
import type { SavedVideo } from "@/features/music/types/saved-videos";
import { authClient } from "@/lib/auth-client";

/**
 * A Kept List (glossary, ADR 0026) as this phone remembers it: the videos it listed at the last
 * read, and for the Favourites whose they are (each user's are a list of their own). A stopped
 * one stays noted, so it is never taken up again on its own, holding only the copy left behind
 * because it was playing, for the next check to delete.
 */
type KeptList = { id: string; userId: string | null; videoIds: string[]; stopped?: true };
// The videos of a list, as Local Copies to keep
type Metas = Parameters<typeof keepAllLocally>[0];

const NONE: KeptList[] = [];
const listeners = new Set<() => void>();
let lists = NONE;
let ready = false;

const changed = () => {
  for (const listener of listeners) listener();
};

// Read from the phone once, before any change; until then (and where the storage fails) none
let loading: Promise<void> | null = null;
const loaded = () =>
  (loading ??= readKeptLists()
    .then(
      (stored) => {
        if (Array.isArray(stored)) lists = stored as KeptList[];
      },
      () => undefined,
    )
    .then(() => {
      ready = true;
      changed();
    }));

/** This phone's Kept Lists, stopped ones too, as far as read. */
export const keptLists = () => lists;

// One write after another, so an older list never lands last
let writes = Promise.resolve();

const save = (next: KeptList[]) => {
  lists = next;
  changed();
  writes = writes
    .then(() => writeKeptLists(next))
    .catch((error: unknown) => {
      console.error("Kept Lists not saved", error);
    });
};

const same = (a: KeptList, id: string, userId: string | null) => a.id === id && a.userId === userId;

const record = (list: KeptList) => {
  save([...lists.filter((l) => !same(l, list.id, list.userId)), list]);
};

/** Whether one of these Kept Lists holds the video. */
export const holds = (from: KeptList[], videoId: string) =>
  from.some((list) => list.videoIds.includes(videoId));

// Who is signed in; none when it cannot be told (no network)
const signedIn = async () => {
  try {
    return (await authClient.getSession()).data?.user.id ?? null;
  } catch {
    return null;
  }
};

// Whose the list is: the signed-in user's for the Favourites (undefined when that cannot be
// told, so nothing is noted), nobody's for a Playlist
const ownerOf = async (id: string) =>
  id === SAVED_VIDEOS_LIST ? ((await signedIn()) ?? undefined) : null;

// Deletes these videos' copies (either kind) unless another Kept List holds them; the Playing
// one stays till it stops, and is returned so its list holds it until the next check deletes it
const dropCopies = async (videoIds: string[], list: KeptList) => {
  const others = keptLists().filter((l) => !same(l, list.id, list.userId));
  const later: string[] = [];
  for (const videoId of videoIds) {
    if (holds(others, videoId)) continue;
    if (videoId === playingCopy()) {
      later.push(videoId);
      continue;
    }
    await removeCopiesOf(videoId);
  }
  return later;
};

/** Makes the list a Kept List on this phone and copies what of it is missing. */
export const keepList = async (id: string, metas: Metas) => {
  // Copying starts at once: the button shows it running while the list is noted
  const copying = keepAllLocally(metas);
  await loaded();
  const userId = await ownerOf(id);
  if (userId !== undefined) record({ id, userId, videoIds: metas.map((meta) => meta.videoId) });
  await copying;
};

/**
 * Makes a list already wholly on the phone a Kept List, unless this phone noted it before (kept
 * or stopped): lists kept before Kept Lists existed need no tap.
 */
export const adoptList = async (id: string, metas: Metas) => {
  await loaded();
  const userId = await ownerOf(id);
  if (userId === undefined || lists.some((l) => same(l, id, userId))) return;
  record({ id, userId, videoIds: metas.map((meta) => meta.videoId) });
};

/** Stops keeping the list: deletes its copies that no other Kept List holds. */
export const stopKeeping = async (id: string) => {
  await loaded();
  const userId = await ownerOf(id);
  const list = lists.find((l) => userId !== undefined && same(l, id, userId) && !l.stopped);
  if (!list) return;
  const stopped: KeptList = { id, userId: list.userId, videoIds: [], stopped: true };
  record(stopped);
  const later = await dropCopies(list.videoIds, stopped);
  if (later.length > 0) record({ ...stopped, videoIds: later });
};

// The list as it is now: its playable videos as copies, and every video it lists when read
// whole (null when not: a video missing there has not left)
const readList = async (id: string) => {
  if (id === SAVED_VIDEOS_LIST) {
    const videos = await fetchSaved<SavedVideo>(ROUTES.musicSavedVideosApi);
    const metas = videos.map((video) => ({ ...video, kind: "audio" as const }));
    // A full page may hold only the newest
    const whole = videos.length < SAVED_VIDEOS_LIMIT;
    return { metas, listed: whole ? metas.map((meta) => meta.videoId) : null };
  }
  const { playlist, listed } = await fetchWholePlaylist(`${ROUTES.musicPlaylistsApi}/${id}`);
  const metas = playlist.videos.map((video) => ({ ...video, kind: "audio" as const }));
  return { metas, listed };
};

// Deletes first, so the space freed counts, then copies what joined; a stopped list only
// deletes the copy it left behind while that played
const follow = async (list: KeptList) => {
  if (list.stopped) {
    const later = await dropCopies(list.videoIds, list);
    // Kept again meanwhile: stays kept
    if (lists.some((l) => same(l, list.id, list.userId) && l.stopped)) {
      record({ ...list, videoIds: later });
    }
    return;
  }
  const fresh = await readList(list.id).catch(() => null);
  if (!fresh) return;
  const { listed, metas } = fresh;
  // Not read whole: what joined is copied, nothing is deleted
  const held = listed ?? [...list.videoIds, ...metas.map((meta) => meta.videoId)];
  const later = await dropCopies(
    list.videoIds.filter((videoId) => !held.includes(videoId)),
    list,
  );
  // Stopped meanwhile: stays stopped
  if (!lists.some((l) => same(l, list.id, list.userId) && !l.stopped)) return;
  record({ ...list, videoIds: [...new Set([...held, ...later])] });
  await keepAllLocally(metas);
};

// One check after another, so two never delete and copy the same list at once
let checks = Promise.resolve();

/**
 * Brings the Kept Lists (or only those of `ids`) in line with their lists now. Kept Favourites
 * follow only while the user who kept them is signed in.
 */
export const followKeptLists = (ids?: string[]) => {
  checks = checks.then(async () => {
    await loaded();
    const user = await signedIn();
    for (const list of lists) {
      if (ids && !ids.includes(list.id)) continue;
      if (list.id === SAVED_VIDEOS_LIST && list.userId !== user) continue;
      if (list.stopped && list.videoIds.length === 0) continue;
      await follow(list).catch((error: unknown) => {
        console.error("Kept List check stopped", error);
      });
    }
  });
  return checks;
};

/**
 * Deletes everything Bom Time keeps on the phone. Every Kept List stops first, the other user's
 * kept Favourites too, so none copies again; then every Local Copy goes, the Playing one too. A
 * check still running stops before it copies (follow), so this does not wait for it.
 */
export const deleteEverything = async () => {
  await loaded();
  save(lists.map(({ id, userId }) => ({ id, userId, videoIds: [], stopped: true as const })));
  await removeAllLocalCopies();
};

const subscribe = (listener: () => void) => {
  void loaded();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** This phone's Kept Lists, none on the server. */
export const useKeptLists = () => useSyncExternalStore(subscribe, keptLists, () => NONE);

const isReady = () => ready;

/**
 * Whether this phone keeps the list, for the signed-in user's Favourites; null until that can
 * be told (the noted lists read, the user known).
 */
export const useIsKept = (id: string) => {
  const all = useKeptLists();
  const known = useSyncExternalStore(subscribe, isReady, () => false);
  const session = authClient.useSession();
  const userId = id === SAVED_VIDEOS_LIST ? session.data?.user.id : null;
  if (!known || userId === undefined) return null;
  return all.some((l) => same(l, id, userId) && !l.stopped);
};

/** Checks the Kept Lists when the app opens or comes back to the front with a network. */
export const useFollowKeptLists = () => {
  const check = () => {
    if (navigator.onLine) void followKeptLists();
  };
  useMount(check);
  useEventListener(
    "visibilitychange",
    () => {
      if (document.visibilityState === "visible") check();
    },
    { target: () => document },
  );
};
