"use client";

import {
  AudioPlayer,
  AudioPlayerNext,
  AudioPlayerPlay,
  AudioPlayerPrevious,
  AudioPlayerSeek,
  AudioPlayerSkipBack,
  AudioPlayerSkipForward,
  AudioPlayerTime,
} from "@/components/ui/audio-player";

/**
 * audiocn's player controls (ADR 0010), driven by a controller from outside. Give the buttons an
 * aria-label in the user's language: audiocn's own labels are English.
 */
export const AppAudioPlayer = AudioPlayer;

export {
  AudioPlayerNext as AppAudioPlayerNext,
  AudioPlayerPlay as AppAudioPlayerPlay,
  AudioPlayerPrevious as AppAudioPlayerPrevious,
  AudioPlayerSeek as AppAudioPlayerSeek,
  AudioPlayerSkipBack as AppAudioPlayerSkipBack,
  AudioPlayerSkipForward as AppAudioPlayerSkipForward,
  AudioPlayerTime as AppAudioPlayerTime,
};
