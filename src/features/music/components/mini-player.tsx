"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";

import { AppAudioPlayer, AppAudioPlayerNext } from "@/components/app-audio-player";
import { AppButton } from "@/components/app-button";
import { AppGlass } from "@/components/app-glass";
import { AppSkeleton } from "@/components/app-skeleton";
import { PlayButton } from "@/features/music/components/play-button";
import { NextIcon } from "@/features/music/components/player-icons";
import { videoThumbnail } from "@/features/music/utils/paths";
import type { AudioPlayerController } from "@/lib/hooks/use-audio-player";

type Props = {
  videoId: string;
  /** null while the video's details load */
  title: string | null;
  /** The channel; empty while the video cannot play */
  author: string;
  controller: AudioPlayerController;
  /** Playing from a list: the next video; undefined plays the video alone */
  onNext: (() => void) | undefined;
  onOpen: () => void;
};

/** The thumbnail, title and channel, or their placeholders while the details load. */
const BarTitle = ({ videoId, title, author }: Pick<Props, "videoId" | "title" | "author">) => {
  const t = useTranslations();
  return title === null ? (
    <>
      <AppSkeleton className="aspect-video w-16 shrink-0 rounded" />
      <span className="grid min-w-0 gap-1">
        <AppSkeleton className="h-4 w-32" />
        <AppSkeleton className="h-3 w-20" />
        <span className="sr-only">{t("music.loading")}</span>
      </span>
    </>
  ) : (
    <>
      <span className="relative aspect-video w-16 shrink-0 overflow-hidden rounded bg-muted">
        {/* unoptimized: Next's optimizer would fetch the proxy without the session cookie */}
        <Image
          src={videoThumbnail(videoId)}
          alt=""
          fill
          unoptimized
          sizes="64px"
          className="object-cover"
        />
      </span>
      <span className="grid min-w-0">
        <span className="truncate text-sm font-medium">{title}</span>
        <span className="truncate text-xs text-muted-foreground">{author}</span>
      </span>
    </>
  );
};

/**
 * The mini bar floating just above the tab bar while something plays, with a gap the page shows
 * through: the thumbnail, title and channel (a tap opens the full view), play or pause and next,
 * and how far it is along its bottom edge.
 */
export const MiniPlayer = ({ videoId, title, author, controller, onNext, onOpen }: Props) => {
  const t = useTranslations();
  const { currentTime, duration } = controller;
  return (
    // 0.5rem above the tab bar, in line with its sides: the gap belongs to the design (docs/adr/0013)
    <AppGlass className="fixed inset-x-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] z-20 mx-auto max-w-lg overflow-hidden rounded-3xl">
      <AppAudioPlayer
        player={controller}
        onNext={onNext}
        aria-label={t("music.playing")}
        className="relative flex-nowrap gap-2 px-3 py-2"
      >
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-primary"
          style={{ scale: `${String(duration > 0 ? currentTime / duration : 0)} 1` }}
        />
        <AppButton
          type="button"
          onClick={onOpen}
          aria-haspopup="dialog"
          variant="ghost"
          className="min-w-0 flex-1 justify-start gap-3 px-0 text-start hover:bg-transparent"
        >
          <BarTitle videoId={videoId} title={title} author={author} />
        </AppButton>
        <PlayButton controller={controller} />
        <AppAudioPlayerNext aria-label={t("music.next")} className="size-11">
          <NextIcon />
        </AppAudioPlayerNext>
      </AppAudioPlayer>
    </AppGlass>
  );
};
