"use client";

import { AudioLines } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { memo } from "react";

import {
  AppTrackList,
  AppTrackListItem,
  AppTrackListItemContent,
  AppTrackListItemDescription,
  AppTrackListItemDuration,
  AppTrackListItemIndex,
  AppTrackListItemTitle,
} from "@/components/app-track-list";
import { restartList } from "@/features/music/hooks/use-play-queue";
import type { PlaybackList } from "@/features/music/types/playlist";
import { formatDuration } from "@/features/music/utils/duration";
import { videoThumbnail, watchPath } from "@/features/music/utils/paths";

type Props = {
  list: PlaybackList;
  /** The video ids in the order they play (the Playing View's, Shuffle included); else the list's own */
  order?: string[];
  /** The Playing video, marked with an equaliser over its thumbnail */
  current?: string;
  /** Whether the Playing video's sound is playing: the equaliser moves, else it stands still */
  playing?: boolean;
};

/** The list's videos in the given order: ids it does not hold (gone meanwhile) are left out. */
const inOrder = ({ videos }: PlaybackList, order: string[] | undefined) => {
  if (!order) return videos;
  const byId = new Map(videos.map((video) => [video.videoId, video]));
  return order.flatMap((id) => byId.get(id) ?? []);
};

/** The thumbnail, with TrackList's equaliser over it on the Playing video. */
const Thumbnail = ({ videoId, isCurrent }: { videoId: string; isCurrent: boolean }) => (
  <span className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-lg bg-muted">
    {/* unoptimized: Next's optimizer would fetch the proxy without the session cookie */}
    <Image
      src={videoThumbnail(videoId)}
      alt=""
      fill
      unoptimized
      sizes="112px"
      className="object-cover"
    />
    {isCurrent && (
      // Hidden from screen readers: its label is English, and the row is already current
      <span aria-hidden="true" className="absolute inset-0 grid place-items-center bg-black/50">
        <AppTrackListItemIndex className="w-auto">
          <AudioLines className="size-5" />
        </AppTrackListItemIndex>
      </span>
    )}
  </span>
);

/**
 * A list's videos as audiocn's TrackList (ADR 0010), each a link that plays it as Playing; the
 * Playing one is current, with TrackList's equaliser over its thumbnail. Picked from the list's
 * own order, a video starts the list anew (shuffled again with Shuffle); picked from the play
 * order, the order stays.
 */
const Rows = ({ list, order, current, playing = false }: Props) => (
  // min-w-0: in a grid (the Playlist page) a one-line title would widen the list past the screen
  <AppTrackList size="lg" className="min-w-0 gap-2">
    {inOrder(list, order).map((video, index) => {
      const isCurrent = video.videoId === current;
      return (
        <AppTrackListItem
          // A video may be in a Playlist twice
          key={`${video.videoId}-${String(index)}`}
          active={isCurrent}
          playing={isCurrent && playing}
          // The link inside takes focus and the tap, not the row
          tabIndex={-1}
          className="p-0 text-base"
        >
          <Link
            href={watchPath(video.videoId, list.id)}
            onClick={() => {
              if (!order) restartList(list.id);
            }}
            className="flex min-w-0 flex-1 items-start gap-3 rounded-lg p-1"
          >
            <Thumbnail videoId={video.videoId} isCurrent={isCurrent} />
            <AppTrackListItemContent>
              <AppTrackListItemTitle>{video.title}</AppTrackListItemTitle>
              <AppTrackListItemDescription className="mt-1 text-sm">
                {video.author}
              </AppTrackListItemDescription>
            </AppTrackListItemContent>
            <AppTrackListItemDuration className="text-sm">
              {formatDuration(video.lengthSeconds)}
            </AppTrackListItemDuration>
          </Link>
        </AppTrackListItem>
      );
    })}
  </AppTrackList>
);

// memo: the player re-renders the Playing View on every tick, and hundreds of rows redrawn each time
// starve every other page's render (a Library page never loads while sound plays)
export const PlaylistVideos = memo(Rows);
