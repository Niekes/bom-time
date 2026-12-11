"use client";

import { useTranslations } from "next-intl";
import { type ComponentProps, useEffect, useEffectEvent, useRef, useState } from "react";

import { AppSheet } from "@/components/app-sheet";
import { MiniPlayer } from "@/features/music/components/mini-player";
import { PlayingView } from "@/features/music/components/playing-view";
import { SaveVideoButton } from "@/features/music/components/save-video-button";
import { useMediaController } from "@/features/music/hooks/use-media-controller";
import { usePlayQueue } from "@/features/music/hooks/use-play-queue";
import type { Playing, PlayingData } from "@/features/music/types/playing";
import type { PlaybackList } from "@/features/music/types/playlist";
import type { SkipSegment } from "@/features/music/types/skip";

// Stands in for the list while a video plays alone, so the queue hook always runs
const NO_LIST: PlaybackList = { id: "", title: null, videos: [], shuffles: false };

const NO_SEGMENTS: SkipSegment[] = [];

type Props = {
  videoId: string;
  /** This video's details, or until they arrive the last video's from the same list */
  data: PlayingData | null;
  actions: Playing;
  /** Told whether the sound plays, so lists can show it (usePlayingVideo) */
  onSound: (sounding: boolean) => void;
};

const idOf = (data: PlayingData) => (data.ok ? data.video.videoId : data.videoId);

/** Why the video cannot play, as a message: the backend down, or YouTube refusing it for a while or for good. */
const FAILURE_MESSAGE = {
  notFound: "music.unavailable",
  unavailable: "music.unavailable",
  blocked: "music.blocked",
  upstream: "music.upstream",
} as const;

/** A video that cannot play in a list: Autoplay goes on to the next one without asking. */
const useSkipUnplayable = (
  data: PlayingData | null,
  videoId: string,
  skip: (step: 1 | -1) => boolean,
) => {
  const goOn = useEffectEvent(() => skip(1));
  // Once per video, though StrictMode runs the effect twice
  const done = useRef<string | null>(null);
  // Only a video YouTube refuses; with Invidious down every next video would fail too
  const unplayable =
    data?.ok === false &&
    (data.reason === "unavailable" || data.reason === "blocked") &&
    data.list !== null;
  useEffect(() => {
    if (done.current === videoId || !unplayable) return;
    done.current = videoId;
    goOn();
  }, [unplayable, videoId]);
};

type BodyProps = Omit<ComponentProps<typeof PlayingView>, "video" | "segments"> & {
  details: PlayingData | null;
};

/**
 * The full view's content: the video, or why it cannot play.
 * shortcut: a video that cannot play drops the <video>, so the one after it starts in a new
 * element (which a locked iPhone may refuse); keep the player mounted if that bites.
 */
const SessionBody = ({ details, ...props }: BodyProps) => {
  const t = useTranslations();
  return details?.ok === false ? (
    <p role="alert" className="mt-4">
      {t(FAILURE_MESSAGE[details.reason])}
    </p>
  ) : (
    <PlayingView
      video={details?.video ?? null}
      segments={details?.segments ?? NO_SEGMENTS}
      {...props}
    />
  );
};

type Play = Playing["play"];

/**
 * This video's details (null until they arrive), whether it plays from the phone, and the list it
 * plays from with its queue: Autoplay, previous and next, and Shuffle.
 */
const useSessionQueue = (videoId: string, data: PlayingData | null, play: Play) => {
  const details = data && idOf(data) === videoId ? data : null;
  const list = data?.list ?? null;
  // Never past NO_LIST, which has no videos
  const from = list ?? NO_LIST;
  const queue = usePlayQueue(from, videoId);
  const skip = (step: 1 | -1) => {
    const next = queue.skip(step);
    if (next) play(next, from.id);
    return next !== null;
  };
  useSkipUnplayable(details, videoId, skip);
  // While the details load, the video before in the list tells whether it plays from the phone
  const shown = details ?? data;
  const local = shown?.ok === true && shown.local === true;
  return { details, list, local, queue, onSkip: list ? skip : undefined };
};

/** The mini bar's title and channel: the video's, why it cannot play, or none yet (loading). */
const barText = (details: PlayingData | null) => {
  if (!details) return { title: null, author: "" };
  return details.ok
    ? { title: details.video.title, author: details.video.author }
    : ({ titleKey: FAILURE_MESSAGE[details.reason], author: "" } as const);
};

/**
 * One video as Playing: its player in the full view, the mini bar, and the list it plays
 * from with Autoplay, previous and next, and Shuffle.
 */
export const PlayingSession = ({ videoId, data, actions, onSound }: Props) => {
  const t = useTranslations();
  const { play, open, setOpen } = actions;
  const { details, list, local, queue, onSkip } = useSessionQueue(videoId, data, play);
  const [element, setElement] = useState<HTMLVideoElement | null>(null);
  const [loading, setLoading] = useState(false);
  const controller = useMediaController(element, loading, open);
  useEffect(() => {
    onSound(controller.playing);
  }, [onSound, controller.playing]);
  const bar = barText(details);
  return (
    <>
      {/* Keeps the end of the page clear of the mini bar and its gap */}
      <div aria-hidden="true" className="h-18" />
      <MiniPlayer
        videoId={videoId}
        title={"title" in bar ? bar.title : t(bar.titleKey)}
        author={bar.author}
        controller={controller}
        onNext={onSkip && (() => onSkip(1))}
        onOpen={() => {
          setOpen(true);
        }}
      />
      {/* Stays mounted while closed, so the <video> plays on (docs/adr/0018) */}
      <AppSheet
        open={open}
        onClose={() => {
          setOpen(false);
        }}
        label={t("music.playing")}
        closeLabel={t("music.closePlaying")}
        // The heart needs the server: not on a Local Copy
        right={details?.ok && !details.local && <SaveVideoButton video={details.video} />}
      >
        <SessionBody
          videoId={videoId}
          details={details}
          local={local}
          list={list}
          controller={controller}
          onSkip={onSkip}
          onElement={setElement}
          onLoading={setLoading}
          shuffle={list?.shuffles ? { on: queue.shuffle, set: queue.setShuffle } : null}
          order={queue.order}
          nextVideoId={list && queue.skip(1)}
        />
      </AppSheet>
    </>
  );
};
