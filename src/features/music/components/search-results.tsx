"use client";

import Image from "next/image";
import Link, { useLinkStatus } from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import { ROUTES } from "@/const/routes";
import type { SearchChannel, SearchPlaylist, SearchVideo } from "@/features/music/types/search";
import { formatDuration } from "@/features/music/utils/duration";
import { watchPath } from "@/features/music/utils/paths";

type VideoCardProps = {
  video: SearchVideo;
  /** The line under the title; channel and upload date by default */
  detail?: string;
  /** The list the video plays from, with Autoplay */
  list?: string | undefined;
};

// The watch page has no loading screen (it would cut off the player when a list skips), so the card shows the wait
const PendingCover = () => {
  const { pending } = useLinkStatus();
  return pending ? <span className="absolute inset-0 animate-pulse bg-background/60" /> : null;
};

export const VideoCard = ({ video, detail, list }: VideoCardProps) => {
  const t = useTranslations();
  const format = useFormatter();
  return (
    <Link href={watchPath(video.videoId, list)} className="group grid gap-2">
      <div className="relative aspect-video overflow-hidden rounded-md bg-muted">
        {/* unoptimized: Next's optimizer would fetch the proxy without the session cookie */}
        <Image
          src={video.thumbnail}
          alt=""
          fill
          unoptimized
          sizes="(min-width: 640px) 33vw, 100vw"
          className="object-cover"
        />
        <PendingCover />
        <span className="absolute right-1 bottom-2 rounded bg-black/80 px-1 text-xs text-white">
          {formatDuration(video.lengthSeconds)}
        </span>
        {video.progress !== undefined && (
          <span className="absolute inset-x-0 bottom-0 h-1 bg-white/40">
            <span
              className="block h-full bg-red-600"
              style={{ width: `${String(video.progress * 100)}%` }}
            />
            <span className="sr-only">{t("music.watched", { share: video.progress })}</span>
          </span>
        )}
      </div>
      <span className="line-clamp-2 font-medium group-hover:underline">{video.title}</span>
      <span className="text-sm text-muted-foreground">
        {detail ??
          [video.author, format.relativeTime(new Date(video.published * 1000))].join(" · ")}
      </span>
    </Link>
  );
};

export const ChannelCard = ({ channel }: { channel: SearchChannel }) => {
  const t = useTranslations();
  return (
    <Link
      href={`${ROUTES.musicChannel}/${channel.channelId}`}
      className="group flex items-center gap-3"
    >
      <div className="size-16 shrink-0 overflow-hidden rounded-full bg-muted">
        {channel.thumbnail && (
          <Image src={channel.thumbnail} alt="" width={64} height={64} unoptimized />
        )}
      </div>
      <span className="grid">
        <span className="font-medium group-hover:underline">{channel.name}</span>
        <span className="text-sm text-muted-foreground">
          {t("music.subscribers", { count: channel.subCount })}
        </span>
      </span>
    </Link>
  );
};

export const PlaylistCard = ({ playlist }: { playlist: SearchPlaylist }) => {
  const t = useTranslations();
  return (
    <Link href={`${ROUTES.musicPlaylist}/${playlist.playlistId}`} className="group grid gap-2">
      <div className="relative aspect-video overflow-hidden rounded-md bg-muted">
        {playlist.thumbnail && (
          <Image
            src={playlist.thumbnail}
            alt=""
            fill
            unoptimized
            sizes="(min-width: 640px) 33vw, 100vw"
            className="object-cover"
          />
        )}
        <span className="absolute right-1 bottom-2 rounded bg-black/80 px-1 text-xs text-white">
          {t("music.playlistVideos", { count: playlist.videoCount })}
        </span>
      </div>
      <span className="line-clamp-2 font-medium group-hover:underline">{playlist.title}</span>
      <span className="text-sm text-muted-foreground">
        {[t("music.playlist"), playlist.author].join(" · ")}
      </span>
    </Link>
  );
};
