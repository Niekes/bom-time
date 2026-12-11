"use client";

import { useEffect, useMemo, useReducer } from "react";

import { clamp } from "@/lib/audio/decibels";
import { createFrameEmitter, type FrameEmitter } from "@/lib/audio/frame-source";
import type { AudioPlayerController, AudioPlayerStatus } from "@/lib/hooks/use-audio-player";

// The events after which the element's state is read again
const EVENTS = [
  "durationchange",
  "emptied",
  "ended",
  "error",
  "loadedmetadata",
  "pause",
  "playing",
  "progress",
  "ratechange",
  "seeked",
  "timeupdate",
  "volumechange",
  "waiting",
];

const statusOf = (element: HTMLMediaElement | null, loading: boolean): AudioPlayerStatus => {
  if (!element) return "idle";
  // Paused while the video loads (it still holds the one before); the autoplay attribute starts it after
  if (loading && element.paused) return element.autoplay ? "loading" : "paused";
  if (element.error) return "error";
  if (element.ended) return "ended";
  if (element.paused) return "paused";
  return element.readyState < HTMLMediaElement.HAVE_FUTURE_DATA ? "loading" : "playing";
};

type Actions = Pick<
  AudioPlayerController,
  "play" | "pause" | "toggle" | "seek" | "setVolume" | "setMuted" | "setPlaybackRate" | "setLoop"
>;

// What the controls do to the element; outside the hook, which may not change its arguments
const actionsFor = (
  element: HTMLMediaElement | null,
  time: FrameEmitter<number>,
  { loading, refresh }: { loading: boolean; refresh: () => void },
): Actions => {
  const play = async () => {
    if (loading && element) {
      // Playing now would play the video before; the autoplay attribute starts this one once loaded
      element.toggleAttribute("autoplay", true);
      refresh();
      return;
    }
    // Refused (no user gesture yet): the play button stays as it is
    await element?.play().catch(() => undefined);
  };
  const pause = () => {
    if (!element) return;
    // A new video's load starts it through the autoplay attribute: off, it stays paused (useLoad turns it on again)
    element.toggleAttribute("autoplay", false);
    element.pause();
    refresh();
  };
  return {
    play,
    pause,
    toggle: async () => {
      if (element && (loading ? element.autoplay : !element.paused)) pause();
      else await play();
    },
    seek: (seconds) => {
      if (!element) return;
      element.currentTime = clamp(seconds, 0, finite(element.duration) || seconds);
      time.emit(element.currentTime);
    },
    setVolume: (volume) => {
      if (element) element.volume = clamp(volume, 0, 1);
    },
    setMuted: (muted) => {
      if (element) element.muted = muted;
    },
    setPlaybackRate: (rate) => {
      if (element) element.playbackRate = rate;
    },
    setLoop: (loop) => {
      if (element) element.loop = loop;
    },
  };
};

const finite = (seconds: number) => (Number.isFinite(seconds) ? seconds : 0);

type Readings = Pick<
  AudioPlayerController,
  "currentTime" | "duration" | "buffered" | "volume" | "muted" | "playbackRate" | "loop" | "error"
>;

const IDLE: Readings = {
  currentTime: 0,
  duration: 0,
  buffered: 0,
  volume: 1,
  muted: false,
  playbackRate: 1,
  loop: false,
  error: null,
};

// The element's state as audiocn's controls read it
const readingsOf = (element: HTMLMediaElement | null): Readings => {
  if (!element) return IDLE;
  const { buffered } = element;
  return {
    currentTime: element.currentTime,
    duration: finite(element.duration),
    buffered: buffered.length ? buffered.end(buffered.length - 1) : 0,
    volume: element.volume,
    muted: element.muted,
    playbackRate: element.playbackRate,
    loop: element.loop,
    error: element.error,
  };
};

/**
 * audiocn's player controller over a media element someone else plays (the Playing <video>,
 * ADR 0028): audiocn's own useAudioPlayer always plays an <audio> it creates itself.
 */
export const useMediaController = (
  element: HTMLMediaElement | null,
  /** Whether the element is still loading the video, before autoplay starts it */
  loading = false,
  /**
   * Whether the seek bar is on screen (the Playing View is open): only then is the time sent on
   * every frame. A redraw on every frame behind the closed view keeps a page from ever loading
   */
  seekBarShown = true,
): AudioPlayerController => {
  const [, refresh] = useReducer((count: number) => count + 1, 0);
  const time = useMemo(() => createFrameEmitter<number>(), []);
  useEffect(() => {
    if (!element) return;
    const listeners = new AbortController();
    for (const event of EVENTS) {
      element.addEventListener(event, refresh, { signal: listeners.signal });
    }
    return () => {
      listeners.abort();
    };
  }, [element]);
  const status = statusOf(element, loading);
  const playing = status === "playing";
  useEffect(() => {
    if (!element || !seekBarShown) return;
    // Shown again, it starts where the video is, though paused or moved on meanwhile
    time.emit(element.currentTime);
    if (!playing) return;
    let frame = requestAnimationFrame(function tick() {
      time.emit(element.currentTime);
      frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [element, playing, seekBarShown, time]);

  return {
    element,
    status,
    playing,
    ...readingsOf(element),
    ...actionsFor(element, time, { loading, refresh }),
    time,
  };
};
