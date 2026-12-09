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
 * audiocn's track list (ADR 0010). Its equaliser is labelled in English: wrap it in
 * aria-hidden, the current row's aria-current already says which one plays.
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
