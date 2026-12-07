"use client";

import { useTranslations } from "next-intl";

import { AppAudioPlayerPlay } from "@/components/app-audio-player";
import { PauseIcon, PlayIcon, SpinnerIcon } from "@/features/music/components/player-icons";
import type { AudioPlayerController } from "@/lib/hooks/use-audio-player";

/** Play or pause; a spinner while the sound loads or stalls, still tappable to pause. */
export const PlayButton = ({ controller }: { controller: AudioPlayerController }) => {
  const t = useTranslations();
  const { status, playing } = controller;
  if (status === "loading")
    return (
      <AppAudioPlayerPlay aria-label={t("music.loading")} aria-busy>
        <SpinnerIcon />
      </AppAudioPlayerPlay>
    );
  return (
    <AppAudioPlayerPlay aria-label={t(playing ? "music.pause" : "music.play")}>
      {playing ? <PauseIcon /> : <PlayIcon />}
    </AppAudioPlayerPlay>
  );
};
