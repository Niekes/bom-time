"use client";

import Image from "next/image";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import { ROUTES } from "@/const/routes";
import type { SearchChannel, SearchVideo } from "@/features/music/types/search";
import { formatDuration } from "@/features/music/utils/duration";

export const VideoCard = ({ video }: { video: SearchVideo }) => {
  const format = useFormatter();
  return (
    <Link href={`${ROUTES.musicWatch}/${video.videoId}`} className="group grid gap-2">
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
        <span className="absolute right-1 bottom-1 rounded bg-black/80 px-1 text-xs text-white">
          {formatDuration(video.lengthSeconds)}
        </span>
      </div>
      <span className="line-clamp-2 font-medium group-hover:underline">{video.title}</span>
      <span className="text-sm text-muted-foreground">
        {[video.author, format.relativeTime(new Date(video.published * 1000))].join(" · ")}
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
