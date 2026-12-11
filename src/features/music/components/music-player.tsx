"use client";

import { useTranslations } from "next-intl";
import { type RefObject, useCallback, useEffect, useRef, useState } from "react";

import { markPlaying, playingCopy } from "@/features/music/api/kept-list-store";
import { playableCopy } from "@/features/music/api/local-copy-store";
import { fetchWholeSound } from "@/features/music/api/whole-sound";
import { SkipNotice } from "@/features/music/components/skip-notice";
import { useMediaSession } from "@/features/music/hooks/use-media-session";
import { useSaveProgress } from "@/features/music/hooks/use-save-progress";
import { useSkipSegments } from "@/features/music/hooks/use-skip-segments";
import type { SkipSegment } from "@/features/music/types/skip";
import type { Video } from "@/features/music/types/video";
import { videoThumbnail } from "@/features/music/utils/paths";
import { withoutStatedLength } from "@/features/music/utils/stated-length";

/** Up Next's whole sound on its way into memory (glossary: Pre-load), and how to stop it. */
type SoundAhead = { videoId: string; sound: Promise<Blob | null>; stop: AbortController };

const loadAhead = (videoId: string): SoundAhead => {
  const stop = new AbortController();
  const sound = fetchWholeSound(videoId, stop.signal);
  // Handled where it is played; one dropped unplayed fails unheard
  sound.catch(() => undefined);
  return { videoId, sound, stop };
};

// The page's one object URL for what plays, replaced by the next one
let playingUrl: string | null = null;
// The one Pre-load, loaded ahead while a video plays
let preloaded: SoundAhead | null = null;

const dropPreload = () => {
  preloaded?.stop.abort();
  preloaded = null;
};

/** The video's sound loaded ahead, taken out so no one drops it; null if none was. */
const takeAhead = (videoId: string) => {
  const ahead = preloaded?.videoId === videoId ? preloaded : null;
  if (ahead) preloaded = null;
  return ahead;
};

/** Lets go of what plays: its object URL and, given the <video>, the sound in it. */
const release = (element?: HTMLVideoElement) => {
  if (playingUrl) URL.revokeObjectURL(playingUrl);
  playingUrl = null;
  if (!element) return;
  // Emptied, not just paused: play must not resume the video before under the next one's name
  element.removeAttribute("src");
  element.load();
};

/** Plays the file in the lasting <video>. */
const playFrom = (element: HTMLVideoElement, file: Blob) => {
  playingUrl = URL.createObjectURL(file);
  element.src = playingUrl;
};

/** What a load reports: that it starts, its failure, that it is done, and whether it plays the Local Copy. */
type Reports = {
  started: () => void;
  fail: (videoId: string) => void;
  loaded: (videoId: string) => void;
  setLocal: (local: boolean) => void;
};

/**
 * The file to play: the Local Copy if the video has one (ADR 0011), else its whole sound (ADR
 * 0028), as loaded ahead if it was; one that failed ahead loads again. null for a video without
 * sound. Needs only the id, so it starts while the details load; stops with `signal`.
 */
const fileOf = async (videoId: string, signal: AbortSignal) => {
  // Taken before anything waits: Up Next moves on in the same render and drops what is left
  const ahead = takeAhead(videoId);
  signal.addEventListener("abort", () => ahead?.stop.abort());
  const copy = await playableCopy(videoId, true).catch(() => null);
  signal.throwIfAborted();
  // Noted before it loads, so a Kept List check leaves the copy about to play (ADR 0026)
  markPlaying(copy ? videoId : null);
  if (copy) {
    ahead?.stop.abort();
    return {
      file: await withoutStatedLength(new Blob([copy.file], { type: copy.type })),
      local: true,
    };
  }
  const sound = await (ahead
    ? ahead.sound.catch(() => fetchWholeSound(videoId, signal))
    : fetchWholeSound(videoId, signal));
  return sound && { file: await withoutStatedLength(sound), local: false };
};

// shortcut: loading and copying a Kept List share the home upload, playing gets no priority; pause
// the copying while a video loads if taps feel slow during a big copy (ADR 0028)
/** Loads the video's file and plays it, or reports why not; a file the phone cannot play fails it. */
const loadAndPlay = (
  element: HTMLVideoElement,
  videoId: string,
  signal: AbortSignal,
  { fail, loaded, setLocal }: Omit<Reports, "started">,
) =>
  fileOf(videoId, signal)
    .then((source) => {
      if (signal.aborted) return;
      if (!source) {
        fail(videoId);
        return;
      }
      playFrom(element, source.file);
      element.addEventListener(
        "error",
        () => {
          fail(videoId);
        },
        { signal },
      );
      setLocal(source.local);
      loaded(videoId);
      // Paused and played again during the load: the autoplay attribute may no longer start it
      if (element.autoplay && element.paused) void element.play().catch(() => undefined);
    })
    .catch(() => {
      if (!signal.aborted) fail(videoId);
    });

/**
 * Loads the video's sound into the lasting <video> (Music plays no picture, ADR 0015), from the
 * beginning (glossary: Progress); a newer video stops it.
 */
const useLoad = (
  video: RefObject<HTMLVideoElement | null>,
  videoId: string,
  { started, fail, loaded, setLocal }: Reports,
) => {
  useEffect(() => {
    // Rendered after the <video>, so its ref is set
    const element = video.current as HTMLVideoElement;
    const stop = new AbortController();
    started();
    // The video before would play on; its position is not this one's Progress
    if (!element.paused) element.pause();
    release(element);
    // A pause during the last load turned the autoplay attribute off; this video starts by itself again
    element.toggleAttribute("autoplay", true);
    void loadAndPlay(element, videoId, stop.signal, { fail, loaded, setLocal });
    return () => {
      stop.abort();
      if (playingCopy() === videoId) markPlaying(null);
    };
  }, [video, videoId, started, fail, loaded, setLocal]);
};

/**
 * Loads Up Next's whole sound ahead (glossary: Pre-load) once this video is in, so Autoplay and
 * next start at once; dropped once it is no longer Up Next. Not for a Local Copy or Offline, where
 * nothing waits on the network.
 */
const usePreloadNext = (nextVideoId: string | null, ready: boolean) => {
  useEffect(() => {
    // Up Next changed (or is gone): what was loaded ahead for the old one would only compete
    if (preloaded?.videoId !== nextVideoId) dropPreload();
    if (!ready || preloaded || !nextVideoId || !navigator.onLine) return;
    let cancelled = false;
    void playableCopy(nextVideoId, true)
      .catch(() => null)
      .then((copy) => {
        if (!cancelled && !copy) preloaded = loadAhead(nextVideoId);
      });
    return () => {
      cancelled = true;
    };
  }, [nextVideoId, ready]);
};

/** Lets go of what plays and what was loaded ahead once the player leaves the page. */
const useRelease = () => {
  useEffect(
    () => () => {
      dropPreload();
      release();
    },
    [],
  );
};

/** Says the video plays from its Local Copy, not from the network. */
const FromDevice = ({ on }: { on: boolean }) => {
  const t = useTranslations();
  return on ? (
    <p className="mt-1 text-center text-xs text-muted-foreground">{t("music.playingFromDevice")}</p>
  ) : null;
};

type Props = {
  videoId: string;
  /** The video's details, null while they load: the sound does not wait for them */
  video: Video | null;
  segments: SkipSegment[];
  /** Playing from a list: goes to the video after (1) or before (-1); false past an end */
  onSkip?: ((step: 1 | -1) => boolean) | undefined;
  /** Hands out the <video> while it is on the page, for controls elsewhere (the mini bar) */
  onElement?: ((element: HTMLVideoElement | null) => void) | undefined;
  /** Whether this video is still loading, until it is in or its load failed */
  onLoading?: ((loading: boolean) => void) | undefined;
  /** The video Autoplay and next go to, loaded ahead; null when none follows */
  nextVideoId?: string | null | undefined;
};

type Track = Parameters<typeof useMediaSession>[1];

// While the details load, whether a list follows is unknown: next and previous wait for them
const WAIT = () => true;

/** The lock screen's controls, and Autoplay: the next video in the list when this one ends. */
const usePlaybackControls = (
  video: RefObject<HTMLVideoElement | null>,
  track: Track,
  onSkip: Props["onSkip"],
  pending: boolean,
) => {
  // The parent hands a new onSkip each render; the handlers below call the latest through a
  // ref, so they stay registered instead of being set up again on every render
  const latest = useRef(onSkip);
  useEffect(() => {
    latest.current = onSkip;
  });
  // Handed out only while onSkip is given, so latest holds one whenever this runs
  const stableSkip = useCallback(
    (step: 1 | -1) => (latest.current as NonNullable<Props["onSkip"]>)(step),
    [],
  );
  const skip = onSkip ? stableSkip : pending ? WAIT : undefined;
  useMediaSession(video, track, skip);
  useEffect(() => {
    const element = video.current;
    if (!element || !skip) return;
    const next = () => skip(1);
    element.addEventListener("ended", next);
    return () => {
      element.removeEventListener("ended", next);
    };
  }, [video, skip]);
};

/**
 * The lasting <video> the sound plays through: off screen and never removed (ADR 0015, 0018), never
 * seen (an old picture Local Copy still carries frames).
 */
const SoundElement = ({ ref }: { ref: RefObject<HTMLVideoElement | null> }) => (
  <div className="sr-only" inert>
    {/* Sound only (ADR 0015, 0028): nothing to caption, so its captions track stays empty */}
    <video ref={ref} autoPlay playsInline className="size-full opacity-0">
      <track kind="captions" />
    </video>
  </div>
);

/**
 * The lock screen's controls and Autoplay, and handing the <video> to controls elsewhere (the
 * mini bar) while it is on the page. Both stay with the <video> from one video to the next.
 */
const useAroundPlayback = (
  video: RefObject<HTMLVideoElement | null>,
  videoId: string,
  meta: Video | null,
  { onSkip, onElement }: Pick<Props, "onSkip" | "onElement">,
) => {
  usePlaybackControls(
    video,
    {
      title: meta?.title ?? "",
      artist: meta?.author ?? "",
      // The larger thumbnail, though YouTube pads it to 4:3
      artwork: videoThumbnail(videoId, "hqdefault"),
      artworkSizes: "480x360",
    },
    onSkip,
    meta === null,
  );
  useEffect(() => {
    onElement?.(video.current);
    return () => onElement?.(null);
  }, [video, onElement]);
};

type TrackProps = {
  video: RefObject<HTMLVideoElement | null>;
  videoId: string;
  meta: Video | null;
  segments: SkipSegment[];
  load: Reports;
};

/**
 * One video in the lasting <video>: its load, its Progress and its Skip Segments. Keyed by the
 * video, so each video starts these afresh.
 */
const Track = ({ video, videoId, meta, segments, load }: TrackProps) => {
  useLoad(video, videoId, load);
  useSaveProgress(
    video,
    videoId,
    meta && { title: meta.title, author: meta.author, authorId: meta.authorId },
  );
  const { skipped, hold } = useSkipSegments(video, segments);
  return (
    skipped && <SkipNotice segment={skipped.segment} onJumpBack={skipped.jumpBack} onHold={hold} />
  );
};

/**
 * The sound in the lasting <video>: which video is in, whether it plays from its Local Copy, and
 * its failure, held back until the details are in (they may say YouTube refuses the video).
 * `load` is what each video's Track reports to; `onLoading` hears whether it still loads.
 */
const useSound = (
  videoId: string,
  meta: Video | null,
  { nextVideoId, onLoading }: { nextVideoId: string | null; onLoading: Props["onLoading"] },
) => {
  const [failed, setFailed] = useState<string | null>(null);
  // The video whose sound is in
  const [inVideoId, setInVideoId] = useState<string | null>(null);
  // Whether the video plays from its Local Copy
  const [local, setLocal] = useState(false);
  useRelease();
  usePreloadNext(nextVideoId, inVideoId === videoId);
  // A load that worked ends the failure before, so a failed video tried again shows its load
  const loaded = useCallback((id: string) => {
    setFailed(null);
    setInVideoId(id);
  }, []);
  // A video loaded again (skipped back to before the next one was in) is not in until it is
  const started = useCallback(() => {
    setInVideoId(null);
  }, []);
  const pending = inVideoId !== videoId && failed !== videoId;
  useEffect(() => {
    onLoading?.(pending);
    // Gone (the video cannot play): nothing loads
    return () => onLoading?.(false);
  }, [onLoading, pending]);
  return {
    local,
    load: { started, fail: setFailed, loaded, setLocal },
    showsFailure: failed === videoId && meta !== null,
  };
};

/**
 * Plays a video from its Local Copy or its whole sound in memory (ADR 0028). A new video loads
 * into the same <video>: iOS lets a locked phone go on playing only in an element that already played.
 */
export const MusicPlayer = ({
  videoId,
  video: meta,
  segments,
  onSkip,
  onElement,
  onLoading,
  nextVideoId = null,
}: Props) => {
  const t = useTranslations();
  const video = useRef<HTMLVideoElement>(null);
  const { local, load, showsFailure } = useSound(videoId, meta, { nextVideoId, onLoading });
  useAroundPlayback(video, videoId, meta, { onSkip, onElement });

  return (
    <>
      {showsFailure && <p role="alert">{t("music.playbackFailed")}</p>}
      {/* Hidden, not removed: the next video plays in the same <video>. contents: only its notices take
          space in the card, never an empty row */}
      <div hidden={showsFailure} className="contents">
        <SoundElement ref={video} />
        <Track key={videoId} {...{ video, videoId, meta, segments, load }} />
        <FromDevice on={local} />
      </div>
    </>
  );
};
