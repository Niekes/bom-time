"use client";

import Image from "next/image";
import Link from "next/link";
import { memo, type ReactNode } from "react";

import { AppPlayingIcon } from "@/components/app-playing-icon";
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
import { usePlayingVideo } from "@/features/music/hooks/use-playing-video";
import type { PlaylistVideo } from "@/features/music/types/playlist";
import { formatDuration } from "@/features/music/utils/duration";
import { videoThumbnail, watchPath } from "@/features/music/utils/paths";

type Props<T extends PlaylistVideo> = {
  videos: T[];
  /** The list they play from, with Autoplay; without one each video plays alone */
  listId?: string;
  /** The video ids in the order they play (the Playing View's, Shuffle included); else the list's own */
  order?: string[];
  /** The line under a video's title; its channel by default */
  detail?: (video: T) => ReactNode;
  /** A button at the end of a video's row, beside its link */
  action?: (video: T) => ReactNode;
};

/** The videos in the given order: ids the list does not hold (gone meanwhile) are left out. */
const inOrder = <T extends PlaylistVideo>(videos: T[], order: string[] | undefined) => {
  if (!order) return videos;
  const byId = new Map(videos.map((video) => [video.videoId, video]));
  return order.flatMap((id) => byId.get(id) ?? []);
};

/** The thumbnail, with the moving audio lines over it on the Playing video. */
const Thumbnail = ({ videoId, marked }: { videoId: string; marked: boolean | null }) => (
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
    {marked !== null && (
      <span className="absolute inset-0 grid place-items-center bg-black/50">
        <AppTrackListItemIndex className="w-auto">
          <AppPlayingIcon playing={marked} />
        </AppTrackListItemIndex>
      </span>
    )}
  </span>
);

/**
 * Videos as audiocn's TrackList (ADR 0010), each a link that plays it as Playing, from the list
 * if given; the Playing one is current, its audio lines moving while its sound plays. Picked from
 * the list's own order, a video starts the list anew (shuffled again with Shuffle); picked from
 * the play order, the order stays.
 */
const Rows = <T extends PlaylistVideo>({ videos, listId, order, detail, action }: Props<T>) => {
  const { videoId: current, sounding } = usePlayingVideo();
  return (
    // min-w-0: in a grid (the Playlist page) a one-line title would widen the list past the screen
    <AppTrackList size="lg" className="min-w-0 gap-2">
      {inOrder(videos, order).map((video, index) => {
        const isCurrent = video.videoId === current;
        return (
          <AppTrackListItem
            // A video may be in a Playlist twice
            key={`${video.videoId}-${String(index)}`}
            active={isCurrent}
            // The link inside takes focus and the tap, not the row
            tabIndex={-1}
            className="p-0 text-base"
          >
            <Link
              href={watchPath(video.videoId, listId)}
              onClick={() => {
                if (listId && !order) restartList(listId);
              }}
              className="flex min-w-0 flex-1 items-start gap-3 rounded-lg p-1"
            >
              <Thumbnail videoId={video.videoId} marked={isCurrent ? sounding : null} />
              <AppTrackListItemContent>
                <AppTrackListItemTitle>{video.title}</AppTrackListItemTitle>
                <AppTrackListItemDescription className="mt-1 text-sm">
                  {detail ? detail(video) : video.author}
                </AppTrackListItemDescription>
              </AppTrackListItemContent>
              <AppTrackListItemDuration className="text-sm">
                {formatDuration(video.lengthSeconds)}
              </AppTrackListItemDuration>
            </Link>
            {action?.(video)}
          </AppTrackListItem>
        );
      })}
    </AppTrackList>
  );
};

// memo: the player re-renders the Playing View on every tick, and hundreds of rows redrawn each time
// starve every other page's render (a Library page never loads while sound plays)
// The cast keeps Rows' type parameter, which memo drops
export const PlaylistVideos = memo(Rows) as typeof Rows;
