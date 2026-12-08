"use client";

import { LoaderCircle, Pause, Play } from "lucide-react";
import { useTranslations } from "next-intl";

import { AppAudioPlayerPlay } from "@/components/app-audio-player";
import type { AudioPlayerController } from "@/lib/hooks/use-audio-player";

/** Play or pause; a spinner while the sound loads or stalls, still tappable to pause. */
export const PlayButton = ({
  controller,
  className,
}: {
  controller: AudioPlayerController;
  className?: string;
}) => {
  const t = useTranslations();
  const { status, playing } = controller;
  if (status === "loading")
    return (
      <AppAudioPlayerPlay aria-label={t("music.loading")} aria-busy className={className}>
        <LoaderCircle className="size-5 animate-spin" />
      </AppAudioPlayerPlay>
    );
  return (
    <AppAudioPlayerPlay
      aria-label={t(playing ? "music.pause" : "music.play")}
      className={className}
    >
      {playing ? (
        <Pause fill="currentColor" className="size-5" />
      ) : (
        <Play fill="currentColor" className="size-5" />
      )}
    </AppAudioPlayerPlay>
  );
};
