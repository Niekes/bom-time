"use client";

import { Drawer } from "@base-ui/react/drawer";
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
import { CloseIcon } from "@/features/music/components/player-icons";
import { PlayingView } from "@/features/music/components/playing-view";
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
};

const idOf = (data: PlayingData) => (data.ok ? data.video.videoId : data.videoId);

/**
 * The full view as a drawer pulled down to close. It stays mounted while closed, so the <video>
 * inside keeps playing behind the mini bar (a locked phone plays on only in that same element).
 */
const PlayingDrawer = ({
  open,
  setOpen,
  children,
}: Pick<Playing, "open" | "setOpen"> & {
  children: ReactNode;
}) => {
  const t = useTranslations();
  return (
    <Drawer.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
      }}
    >
      <Drawer.Portal keepMounted>
        <Drawer.Backdrop className="fixed inset-0 z-30 bg-black opacity-[calc(0.5*(1-var(--drawer-swipe-progress)))] transition-opacity duration-500 data-ending-style:opacity-0 data-starting-style:opacity-0 data-swiping:duration-0" />
        {/* Above the mini bar, the icon bar and the Update bar */}
        <Drawer.Viewport className="fixed inset-0 z-30 flex items-end">
          <Drawer.Popup
            aria-label={t("music.playing")}
            className="h-[calc(100dvh-1.5rem-env(safe-area-inset-top,0px))] w-full translate-y-(--drawer-swipe-movement-y) touch-auto overflow-y-auto overscroll-contain rounded-t-xl bg-background text-foreground transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] outline-none data-ending-style:translate-y-full data-starting-style:translate-y-full data-swiping:select-none motion-reduce:transition-none"
          >
            <div aria-hidden="true" className="mx-auto mt-2 h-1 w-10 rounded-full bg-muted" />
            <Drawer.Content className="mx-auto max-w-3xl px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]">
              <Drawer.Close
                render={<AppButton variant="ghost" size="icon" />}
                aria-label={t("music.closePlaying")}
              >
                <CloseIcon />
              </Drawer.Close>
              {children}
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
};

/** Why the video cannot play, as a message key: the backend down, or YouTube refusing it. */
const failureOf = (data: PlayingData & { ok: false }) =>
  data.reason === "upstream" ? "music.upstream" : "music.unavailable";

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
  const unplayable = data?.ok === false && data.reason === "unavailable" && data.list !== null;
  useEffect(() => {
    if (done.current === videoId || !unplayable) return;
    done.current = videoId;
    goOn();
  }, [unplayable, videoId]);
};

type BodyProps = Omit<ComponentProps<typeof PlayingView>, "video" | "segments" | "local"> & {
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
      {t(failureOf(details))}
    </p>
  ) : (
    <PlayingView
      video={details?.video ?? null}
      segments={details?.segments ?? NO_SEGMENTS}
      local={details?.local === true}
      {...props}
    />
  );
};

type Play = Playing["play"];

/**
 * This video's details (null until they arrive), and the list it plays from with its queue:
 * Autoplay, previous and next, and Shuffle.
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
  return { details, list, queue, onSkip: list ? skip : undefined };
};

/** The mini bar's title and channel: the video's, why it cannot play, or none yet (loading). */
const barText = (details: PlayingData | null) => {
  if (!details) return { title: null, author: "" };
  return details.ok
    ? { title: details.video.title, author: details.video.author }
    : ({ titleKey: failureOf(details), author: "" } as const);
};

/**
 * One video as Playing: its player in the full view, the mini bar, and the list it plays
 * from with Autoplay, previous and next, and Shuffle.
 */
export const PlayingSession = ({ videoId, data, actions }: Props) => {
  const t = useTranslations();
  const { play, open, setOpen } = actions;
  const { details, list, queue, onSkip } = useSessionQueue(videoId, data, play);
  const [element, setElement] = useState<HTMLVideoElement | null>(null);
  const controller = useMediaController(element);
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
      <PlayingDrawer open={open} setOpen={setOpen}>
        <SessionBody
          videoId={videoId}
          details={details}
          list={list}
          open={open}
          controller={controller}
          onSkip={onSkip}
          onElement={setElement}
          shuffle={list?.shuffles ? { on: queue.shuffle, set: queue.setShuffle } : null}
        />
      </PlayingDrawer>
    </>
  );
};
