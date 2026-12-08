"use client";

import { useEffect, useMemo, useState } from "react";

import type { PlaybackList } from "@/features/music/types/playlist";
import { followList, neighbour, playOrder } from "@/features/music/utils/play-order";

// Each list's Shuffle switch and play order, kept while moving from video to video and lost on
// reload (a reload reshuffles). Written only in event handlers and effects, so the server never
// holds any.
const lists = new Map<string, { shuffle: boolean; order: string[] | null }>();

/** Whether Shuffle is on for the list: on for a Playlist unless the user turned it off. */
export const isShuffled = (list: PlaybackList) =>
  list.shuffles && (lists.get(list.id)?.shuffle ?? true);

/** Turns Shuffle on or off for the list, so the next video starts a new order. */
export const setShuffled = (listId: string, on: boolean) => {
  lists.set(listId, { shuffle: on, order: null });
};

/** Forgets the list's play order, so the next video started plays first and the rest follow. */
export const restartList = (listId: string) => {
  const entry = lists.get(listId);
  if (entry) entry.order = null;
};

/**
 * Playing a video from a list: the Shuffle switch, the `order` the list plays in (shown in the
 * Playing View), and `skip`, which returns the video after (1) or before (-1) the current one,
 * or null past an end.
 */
export const usePlayQueue = (list: PlaybackList, current: string) => {
  // Follows the list, which may arrive after the first video started, until the user switches
  const [choice, setChoice] = useState<boolean | null>(null);
  const shuffle = choice ?? isShuffled(list);
  const kept = lists.get(list.id)?.order;
  // Unshuffled, the list's own order as loaded now; shuffled, built from the current video (so
  // it comes first) and kept for the videos that follow, until the list restarts; a kept order
  // follows the list as it changes (a Favourite added or removed meanwhile)
  const order = useMemo(() => {
    const ids = list.videos.map((video) => video.videoId);
    if (!shuffle) return ids;
    return kept?.includes(current) ? followList(kept, ids, current) : playOrder(ids, current, true);
  }, [list.videos, current, shuffle, kept]);
  useEffect(() => {
    if (shuffle) lists.set(list.id, { shuffle, order });
  }, [list.id, shuffle, order]);
  return {
    shuffle,
    setShuffle: (on: boolean) => {
      setChoice(on);
      setShuffled(list.id, on);
    },
    order,
    skip: (step: 1 | -1) => neighbour(order, current, step),
  };
};
