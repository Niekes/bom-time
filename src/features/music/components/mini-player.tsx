"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";

import {
  AppAudioPlayer,
  AppAudioPlayerNext,
  AppAudioPlayerPlay,
} from "@/components/app-audio-player";
import { AppGlass } from "@/components/app-glass";
import { AppSkeleton } from "@/components/app-skeleton";
import { NextIcon, PauseIcon, PlayIcon } from "@/features/music/components/player-icons";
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

/**
 * The mini bar floating just above the tab bar while something plays, with a gap the page shows
 * through: the thumbnail, title and channel (a tap opens the full view), play or pause and next,
 * and how far it is along its bottom edge.
 */
export const MiniPlayer = ({ videoId, title, author, controller, onNext, onOpen }: Props) => {
  const t = useTranslations();
  const { currentTime, duration, playing } = controller;
  return (
    // 0.5rem above the tab bar and from the sides: the gap belongs to the design (docs/adr/0013)
    <AppGlass className="fixed inset-x-2 bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] z-20 mx-auto max-w-lg overflow-hidden rounded-xl border border-border/50 shadow-lg">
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
        <button
          type="button"
          onClick={onOpen}
          aria-haspopup="dialog"
          className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-start"
        >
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
            {title === null ? (
              <>
                <AppSkeleton className="h-4 w-32" />
                <span className="sr-only">{t("music.loading")}</span>
              </>
            ) : (
              <span className="truncate text-sm font-medium">{title}</span>
            )}
            <span className="truncate text-xs text-muted-foreground">{author}</span>
          </span>
        </button>
        <AppAudioPlayerPlay aria-label={t(playing ? "music.pause" : "music.play")}>
          {playing ? <PauseIcon /> : <PlayIcon />}
        </AppAudioPlayerPlay>
        <AppAudioPlayerNext aria-label={t("music.next")} className="size-10">
          <NextIcon />
        </AppAudioPlayerNext>
      </AppAudioPlayer>
    </AppGlass>
  );
};
