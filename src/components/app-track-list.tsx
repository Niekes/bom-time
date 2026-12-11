"use client";

import {
  TrackList,
  TrackListItem,
  TrackListItemContent,
  TrackListItemDescription,
  TrackListItemDuration,
  TrackListItemIndex,
  TrackListItemTitle,
} from "@/components/ui/track-list";

/**
 * audiocn's track list (ADR 0010). Its own equaliser (a row's `playing`) is labelled in English,
 * so rows mark the Playing video with AppPlayingIcon instead; aria-current says which one plays.
 */
export const AppTrackList = TrackList;

export {
  TrackListItem as AppTrackListItem,
  TrackListItemContent as AppTrackListItemContent,
  TrackListItemDescription as AppTrackListItemDescription,
  TrackListItemDuration as AppTrackListItemDuration,
  TrackListItemIndex as AppTrackListItemIndex,
  TrackListItemTitle as AppTrackListItemTitle,
};
