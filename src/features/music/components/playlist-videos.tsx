"use client";

import Image from "next/image";
import Link from "next/link";

import { restartList } from "@/features/music/hooks/use-play-queue";
import type { PlaybackList } from "@/features/music/types/playlist";
import { formatDuration } from "@/features/music/utils/duration";
import { videoThumbnail, watchPath } from "@/features/music/utils/paths";

type Props = { list: PlaybackList; current?: string };

/**
 * A list's videos in its own order, each starting the list from there; the one playing is
 * marked. A tapped video plays first and the rest follow (shuffled again with Shuffle).
 */
export const PlaylistVideos = ({ list, current }: Props) => (
  <ol className="grid gap-2">
    {list.videos.map((video) => (
      <li key={video.videoId}>
        <Link
          href={watchPath(video.videoId, list.id)}
          aria-current={video.videoId === current ? "true" : undefined}
          onClick={() => {
            restartList(list.id);
          }}
          className="group flex items-center gap-3 rounded-xl p-1 aria-[current]:bg-muted"
        >
          <span className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-lg bg-muted">
            {/* unoptimized: Next's optimizer would fetch the proxy without the session cookie */}
            <Image
              src={videoThumbnail(video.videoId)}
              alt=""
              fill
              unoptimized
              sizes="112px"
              className="object-cover"
            />
          </span>
          <span className="grid">
            <span className="line-clamp-2 text-sm font-medium group-hover:underline">
              {video.title}
            </span>
            <span className="text-xs text-muted-foreground">
              {formatDuration(video.lengthSeconds)}
            </span>
          </span>
        </Link>
      </li>
    ))}
  </ol>
);
