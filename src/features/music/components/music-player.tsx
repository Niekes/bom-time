"use client";

import "shaka-player/dist/controls.css";

import { useLocale, useTranslations } from "next-intl";
import { type RefObject, useCallback, useEffect, useRef, useState } from "react";

import { ROUTES } from "@/const/routes";
import { markPlaying, playingCopy } from "@/features/music/api/kept-list-store";
import { playableCopy } from "@/features/music/api/local-copy-store";
import { SkipNotice } from "@/features/music/components/skip-notice";
import { useMediaSession } from "@/features/music/hooks/use-media-session";
import { useSaveProgress } from "@/features/music/hooks/use-save-progress";
import { useSkipSegments } from "@/features/music/hooks/use-skip-segments";
import type { SkipSegment } from "@/features/music/types/skip";
import type { Caption, Video } from "@/features/music/types/video";
import { videoThumbnail } from "@/features/music/utils/paths";
import { loadShaka } from "@/features/music/utils/shaka";

const captionUrl = (videoId: string, caption: Caption) =>
  `${ROUTES.musicStream}/companion/api/v1/captions/${videoId}?${new URLSearchParams({ label: caption.label })}`;

// No caption: an empty track, which the browser ignores
const trackProps = (videoId: string, caption: Caption | undefined) =>
  caption
    ? { src: captionUrl(videoId, caption), srcLang: caption.languageCode, label: caption.label }
    : {};

const NO_CAPTIONS: Caption[] = [];

type Shaka = Awaited<ReturnType<typeof loadShaka>>["default"];
type Player = InstanceType<Shaka["Player"]>;
type Preload = NonNullable<Awaited<ReturnType<Player["preload"]>>>;

const manifestOf = (videoId: string) => `${ROUTES.musicStream}/api/manifest/dash/id/${videoId}`;

// shaka's player with its controls (quality, speed, captions, fullscreen) in the user's language
const createPlayer = (
  shaka: Shaka,
  container: HTMLElement,
  video: HTMLVideoElement,
  locale: string,
) => {
  // Browser fixes (e.g. iOS fullscreen); shaka's own page scan may not have run yet
  shaka.polyfill.installAll();
  const player = new shaka.Player();
  // Sound only (ADR 0015): two minutes ahead are about 2 MB and ride out a weak network
  player.configure("streaming.bufferingGoal", 120);
  const ui = new shaka.ui.Overlay(player, container, video);
  ui.getControls()?.getLocalization()?.changeLocale([locale]);
  // useMediaSession owns the lock screen; shaka's own would blank its artwork on every load
  ui.configure("mediaSession.enabled", false);
  // shaka's 2 attempts per segment (about 1 s) are shorter than a deploy's container swap
  player.configure("streaming.retryParameters.maxAttempts", 5);
  return { player, ui };
};

// The page's one object URL for a Local Copy, replaced by the next load
let localUrl: string | null = null;
// Up Next's stream, loaded ahead while a video plays (one video ahead only), and when
let preloaded: { videoId: string; preload: Preload; at: number } | null = null;

// YouTube's stream addresses expire after some hours: an older Pre-load is loaded afresh
const PRELOAD_KEPT_MS = 60 * 60 * 1000;

const dropPreload = () => {
  void preloaded?.preload.destroy();
  preloaded = null;
};

// shaka rejects a load that a newer one replaced (a quick second switch); that is no failure
const LOAD_INTERRUPTED = 7000;
const interrupted = (error: unknown) =>
  (error as { code?: unknown } | null)?.code === LOAD_INTERRUPTED;

/**
 * Loads the video's stream from the start: as loaded ahead if it was (taken out, so no one drops
 * it), and from its manifest if that failed in the background (shaka reports it only now).
 */
const loadStream = async (player: Player, videoId: string) => {
  if (preloaded && Date.now() - preloaded.at >= PRELOAD_KEPT_MS) dropPreload();
  const ahead = preloaded?.videoId === videoId ? preloaded.preload : null;
  if (ahead) preloaded = null;
  try {
    await player.load(ahead ?? manifestOf(videoId), 0);
  } catch (error) {
    if (!ahead || interrupted(error)) throw error;
    await player.load(manifestOf(videoId), 0);
  }
};

/**
 * Loads the video's Local Copy if it has one (ADR 0011), else the stream, from the start; true for
 * the copy. Needs only the id, so it starts while the video's details are still loading.
 */
const loadVideo = async (
  player: Player,
  videoId: string,
  copy: Awaited<ReturnType<typeof playableCopy>>,
) => {
  if (localUrl) URL.revokeObjectURL(localUrl);
  localUrl = copy && URL.createObjectURL(copy.file);
  await (copy && localUrl ? player.load(localUrl, 0, copy.type) : loadStream(player, videoId));
  return copy !== null;
};

// A caption that fails to load leaves the video playing without it
const addCaptions = (player: Player, videoId: string, captions: Caption[]) =>
  Promise.allSettled(
    captions.map((caption) =>
      player.addTextTrackAsync(
        captionUrl(videoId, caption),
        caption.languageCode,
        "captions",
        "text/vtt",
        undefined,
        caption.label,
      ),
    ),
  );

const failUnlessInterrupted = (fail: () => void) => (error: unknown) => {
  if (!interrupted(error)) fail();
};

// What failed: the player itself (nothing can play), or else the id of the video that failed
const PLAYER_FAILED = "player";
type Fail = (what: string) => void;

/**
 * Starts shaka on the video once and tears it down on leaving. Each video then loads into the
 * same <video>: iOS lets a locked phone go on playing only in an element that already played.
 */
const useShakaPlayer = (
  container: RefObject<HTMLDivElement | null>,
  video: RefObject<HTMLVideoElement | null>,
  locale: string,
  fail: Fail,
) => {
  const [player, setPlayer] = useState<Player | null>(null);
  useEffect(() => {
    let destroy: (() => Promise<unknown>) | undefined;
    let cancelled = false;
    const start = async () => {
      const { default: shaka } = await loadShaka();
      if (cancelled || !container.current || !video.current) return;
      const created = createPlayer(shaka, container.current, video.current, locale);
      destroy = () => created.ui.destroy();
      await created.player.attach(video.current);
      setPlayer(created.player);
    };
    start().catch(() => {
      if (!cancelled) fail(PLAYER_FAILED);
    });
    return () => {
      cancelled = true;
      setPlayer(null);
      dropPreload();
      void destroy?.();
    };
  }, [container, video, locale, fail]);
  return player;
};

const RECOVERIES = 3;

/**
 * Takes the stream up again when a segment failed every attempt: shaka stops a stream that is not
 * live there, silently, once the loaded part has played. After 2, 4 and 8 s; then it says so.
 * shortcut: 3 per video, also for stalls far apart; count per outage if long songs hit the message.
 */
const useRecover = (player: Player | null, videoId: string, fail: Fail) => {
  useEffect(() => {
    if (!player) return;
    let recoveries = 0;
    player.configure("streaming.failureCallback", () => {
      recoveries += 1;
      // false: shaka cannot take this stream up again (a fatal error), so it would stay silent
      if (recoveries > RECOVERIES || !player.retryStreaming(2 ** recoveries)) fail(videoId);
    });
  }, [player, videoId, fail]);
};

/** The last video loaded, and how often: each load drops the captions. */
type Loads = { videoId: string; count: number };

/** What a load reports: its failure, that it is done, and whether it plays the Local Copy. */
type Loading = {
  fail: Fail;
  loaded: (videoId: string) => void;
  setLocal: (local: boolean) => void;
};

/** Loads the video's sound into the player (Music plays no picture, ADR 0015), from the beginning (glossary: Progress). */
const useLoad = (
  video: RefObject<HTMLVideoElement | null>,
  player: Player | null,
  videoId: string,
  { fail, loaded, setLocal }: Loading,
) => {
  useEffect(() => {
    if (!player) return;
    // Rendered after the <video>, so its ref is set
    const element = video.current as HTMLVideoElement;
    let cancelled = false;
    // The video before plays on until this one loads; its position is not this one's Progress
    if (!element.paused) element.pause();
    // A pause during the last load turned the autoplay attribute off; this video starts by itself again
    element.toggleAttribute("autoplay", true);
    // Skipped on before its Local Copy was looked up: the newer video loads, not this one
    playableCopy(videoId, true)
      .catch(() => null)
      .then((copy) => {
        if (cancelled) return;
        // Noted before it loads, so a Kept List check leaves the copy about to play (ADR 0026)
        markPlaying(copy ? videoId : null);
        player.configure("manifest.disableVideo", true);
        return loadVideo(player, videoId, copy);
      })
      .then((local) => {
        if (cancelled) return;
        setLocal(local === true);
        loaded(videoId);
        // Paused and played again during the load: the autoplay attribute may no longer start it
        if (element.autoplay && element.paused) void element.play().catch(() => undefined);
      })
      .catch((error: unknown) => {
        if (!cancelled)
          failUnlessInterrupted(() => {
            fail(videoId);
          })(error);
      });
    return () => {
      cancelled = true;
      if (playingCopy() === videoId) markPlaying(null);
    };
  }, [video, player, videoId, fail, loaded, setLocal]);
};

/** The video's captions in shaka's menu, once its details are in and after every load. */
const useCaptions = (
  player: Player | null,
  videoId: string,
  captions: Caption[] | undefined,
  loads: Loads,
) => {
  useEffect(() => {
    if (!player || !captions || loads.videoId !== videoId) return;
    void addCaptions(player, videoId, captions);
  }, [player, videoId, captions, loads]);
};

// Within a second of the end: the last piece may stop just short of the stated length
const loadedToEnd = ({ buffered, duration }: HTMLVideoElement) =>
  buffered.length > 0 && buffered.end(buffered.length - 1) >= duration - 1;

/**
 * Loads Up Next's stream ahead (glossary: Pre-load) once this video is loaded to its end, so the
 * two never compete and Autoplay and next start at once; not for a Local Copy or Offline, where
 * nothing waits on the network.
 */
const usePreloadNext = (
  video: RefObject<HTMLVideoElement | null>,
  player: Player | null,
  nextVideoId: string | null,
  ready: boolean,
) => {
  useEffect(() => {
    const element = video.current;
    if (!player || !element || !ready || preloaded?.videoId === nextVideoId) return;
    // Up Next changed (or is gone): what was loaded ahead for the old one is no longer wanted
    dropPreload();
    if (!nextVideoId || !navigator.onLine) return;
    let cancelled = false;
    const preloadNext = () => {
      if (!loadedToEnd(element)) return;
      element.removeEventListener("timeupdate", preloadNext);
      playableCopy(nextVideoId, true)
        .catch(() => null)
        .then((copy) => (cancelled || copy ? null : player.preload(manifestOf(nextVideoId), 0)))
        .then((preload) => {
          if (!preload) return;
          if (cancelled) void preload.destroy();
          else preloaded = { videoId: nextVideoId, preload, at: Date.now() };
        })
        // A failed preload only means the next video loads as before
        .catch(() => undefined);
    };
    element.addEventListener("timeupdate", preloadNext);
    return () => {
      cancelled = true;
      element.removeEventListener("timeupdate", preloadNext);
    };
  }, [video, player, nextVideoId, ready]);
};

/** Says the video plays from its Local Copy, not the stream. */
const FromDevice = ({ on }: { on: boolean }) => {
  const t = useTranslations();
  return on ? (
    <p className="mt-1 text-xs text-muted-foreground">{t("music.playingFromDevice")}</p>
  ) : null;
};

type Props = {
  videoId: string;
  /** The video's details, null while they load: the stream does not wait for them */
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

type CaptionedVideoProps = {
  ref: RefObject<HTMLVideoElement | null>;
  videoId: string;
  captions: Caption[];
  poster: string;
};

/** The <video> with a <track> per caption, for the browser's own fullscreen player (iOS). */
const CaptionedVideo = ({ ref, videoId, captions, poster }: CaptionedVideoProps) => {
  const [first, ...rest] = captions;
  return (
    // Never seen: an old picture Local Copy still carries frames (ADR 0015)
    <video ref={ref} autoPlay playsInline poster={poster} className="size-full opacity-0">
      {/* Written out, not mapped: the a11y lint only sees a literal captions <track> */}
      <track kind="captions" {...trackProps(videoId, first)} />
      {rest.map((caption) => (
        <track key={caption.label} kind="captions" {...trackProps(videoId, caption)} />
      ))}
    </video>
  );
};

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
  player: Player | null;
  videoId: string;
  meta: Video | null;
  segments: SkipSegment[];
  load: Parameters<typeof useLoad>[3];
};

/**
 * One video in the lasting <video>: its load, its Progress and its Skip Segments. Keyed by the
 * video, so each video starts these afresh.
 */
const Track = ({ video, player, videoId, meta, segments, load }: TrackProps) => {
  useLoad(video, player, videoId, load);
  useRecover(player, videoId, load.fail);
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

/** Counts the stream's loads, for what each load drops (captions). */
const useLoads = () => {
  const [loads, setLoads] = useState<Loads>({ videoId: "", count: 0 });
  const loaded = useCallback((videoId: string) => {
    setLoads(({ count }) => ({ videoId, count: count + 1 }));
  }, []);
  return { loads, loaded };
};

// Before its details, a failed video may be one YouTube refuses: they will say so instead
const failedNow = (failed: string | null, videoId: string, meta: Video | null) =>
  failed === PLAYER_FAILED || (failed === videoId && meta !== null);

/**
 * The stream in the lasting player: its loads, captions and failure. `load`
 * is what each video's Track needs to load into it.
 */
const useStream = (
  container: RefObject<HTMLDivElement | null>,
  video: RefObject<HTMLVideoElement | null>,
  {
    videoId,
    meta,
    nextVideoId,
  }: { videoId: string; meta: Video | null; nextVideoId: string | null },
) => {
  const locale = useLocale();
  const [failed, setFailed] = useState<string | null>(null);
  // Whether the video plays from its Local Copy
  const [local, setLocal] = useState(false);
  const player = useShakaPlayer(container, video, locale, setFailed);
  const { loads, loaded } = useLoads();
  useCaptions(player, videoId, meta?.captions, loads);
  usePreloadNext(video, player, nextVideoId, loads.videoId === videoId);
  // A load that worked ends the failure before, so a failed video tried again shows its load
  const done = useCallback(
    (id: string) => {
      setFailed(null);
      loaded(id);
    },
    [loaded],
  );
  const loading = { fail: setFailed, loaded: done, setLocal };
  return {
    player,
    local,
    load: loading,
    showsFailure: failedNow(failed, videoId, meta),
    pending: loads.videoId !== videoId && failed !== videoId && failed !== PLAYER_FAILED,
  };
};

/**
 * Plays a video through the stream proxy with shaka-player, or from its Local Copy. The <track>s serve the
 * browser's own fullscreen player (iOS); shaka's menu gets the same captions. A new video
 * loads into the same <video> and player.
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
  const container = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const { player, local, load, showsFailure, pending } = useStream(container, video, {
    videoId,
    meta,
    nextVideoId,
  });
  useAroundPlayback(video, videoId, meta, { onSkip, onElement });
  useEffect(() => {
    onLoading?.(pending);
    // Gone (the video cannot play): nothing loads
    return () => onLoading?.(false);
  }, [onLoading, pending]);

  return (
    <>
      {showsFailure && <p role="alert">{t("music.playbackFailed")}</p>}
      {/* Hidden, not removed: the next video plays in the same <video>. contents: only its notices take
          space in the card, never an empty row */}
      <div hidden={showsFailure} className="contents">
        {/* Off screen, never removed: the sound plays through this <video> (ADR 0015, 0018) */}
        <div className="sr-only" inert>
          <div ref={container}>
            <CaptionedVideo
              ref={video}
              videoId={videoId}
              captions={meta?.captions ?? NO_CAPTIONS}
              poster={videoThumbnail(videoId)}
            />
          </div>
        </div>
        <Track
          key={videoId}
          video={video}
          player={player}
          videoId={videoId}
          meta={meta}
          segments={segments}
          load={load}
        />
        <FromDevice on={local} />
      </div>
    </>
  );
};
