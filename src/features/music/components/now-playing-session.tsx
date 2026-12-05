"use client";

import { useTranslations } from "next-intl";
import {
  type ComponentProps,
  type ReactNode,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";

import { AppButton } from "@/components/app-button";
import { MiniPlayer } from "@/features/music/components/mini-player";
import { NowPlayingView } from "@/features/music/components/now-playing-view";
import { CloseIcon } from "@/features/music/components/player-icons";
import { useMediaController } from "@/features/music/hooks/use-media-controller";
import { usePlayQueue } from "@/features/music/hooks/use-play-queue";
import type { NowPlaying, NowPlayingData } from "@/features/music/types/now-playing";
import type { PlaybackList } from "@/features/music/types/playlist";

// Stands in for the list while a video plays alone, so the queue hook always runs
const NO_LIST: PlaybackList = { id: "", title: null, videos: [], shuffles: false };

type Props = { data: NowPlayingData; nowPlaying: NowPlaying };

/** The full view as a modal <dialog>: closing it keeps the video playing behind the mini bar. */
const NowPlayingDialog = ({
  open,
  setOpen,
  children,
}: Omit<NowPlaying, "play"> & {
  children: ReactNode;
}) => {
  const t = useTranslations();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element || open === element.open) return;
    if (open) element.showModal();
    else element.close();
  }, [open]);
  return (
    <dialog
      ref={dialog}
      aria-label={t("music.nowPlaying")}
      onClose={() => {
        setOpen(false);
      }}
      className="m-0 size-full max-h-none max-w-none overflow-y-auto bg-background p-0 text-foreground"
    >
      <div className="mx-auto max-w-3xl px-4 pt-2 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]">
        <AppButton
          variant="ghost"
          size="icon"
          aria-label={t("music.closeNowPlaying")}
          onClick={() => {
            setOpen(false);
          }}
        >
          <CloseIcon />
        </AppButton>
        {children}
      </div>
    </dialog>
  );
};

/** Why the video cannot play, as a message key: the backend down, or YouTube refusing it. */
const failureOf = (data: NowPlayingData & { ok: false }) =>
  data.reason === "upstream" ? "music.upstream" : "music.unavailable";

/** A video that cannot play in a list: Autoplay goes on to the next one without asking. */
const useSkipUnplayable = (data: NowPlayingData, skip: (step: 1 | -1) => boolean) => {
  const goOn = useEffectEvent(() => skip(1));
  // Once only, though StrictMode runs the effect twice
  const done = useRef(false);
  // Only a video YouTube refuses; with Invidious down every next video would fail too
  const unplayable = !data.ok && data.reason === "unavailable" && data.list !== null;
  useEffect(() => {
    if (done.current || !unplayable) return;
    done.current = true;
    goOn();
  }, [unplayable]);
};

type BodyProps = Omit<ComponentProps<typeof NowPlayingView>, "video" | "segments" | "list"> & {
  data: NowPlayingData;
};

/** The full view's content: the video, or why it cannot play. */
const SessionBody = ({ data, ...props }: BodyProps) => {
  const t = useTranslations();
  return data.ok ? (
    <NowPlayingView video={data.video} segments={data.segments} list={data.list} {...props} />
  ) : (
    <p role="alert" className="mt-4">
      {t(failureOf(data))}
    </p>
  );
};

/**
 * One video as Now Playing: its player in the full view, the mini bar, and the list it plays
 * from with Autoplay, previous and next, and Shuffle.
 */
export const NowPlayingSession = ({ data, nowPlaying }: Props) => {
  const t = useTranslations();
  const { play, open, setOpen } = nowPlaying;
  const { list } = data;
  const videoId = data.ok ? data.video.videoId : data.videoId;
  // Never past NO_LIST, which has no videos
  const from = list ?? NO_LIST;
  const queue = usePlayQueue(from, videoId);
  const [element, setElement] = useState<HTMLVideoElement | null>(null);
  const controller = useMediaController(element);
  const skip = (step: 1 | -1) => {
    const next = queue.skip(step);
    if (next) play(next, from.id);
    return next !== null;
  };
  const onSkip = list ? skip : undefined;
  useSkipUnplayable(data, skip);
  return (
    <>
      {/* Keeps the end of the page clear of the mini bar */}
      <div aria-hidden="true" className="h-16" />
      <MiniPlayer
        videoId={videoId}
        title={data.ok ? data.video.title : t(failureOf(data))}
        author={data.ok ? data.video.author : ""}
        controller={controller}
        onNext={onSkip && (() => onSkip(1))}
        onOpen={() => {
          setOpen(true);
        }}
      />
      <NowPlayingDialog open={open} setOpen={setOpen}>
        <SessionBody
          data={data}
          controller={controller}
          onSkip={onSkip}
          onElement={setElement}
          shuffle={list?.shuffles ? { on: queue.shuffle, set: queue.setShuffle } : null}
        />
      </NowPlayingDialog>
    </>
  );
};
