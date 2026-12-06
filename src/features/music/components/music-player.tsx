"use client";

import "shaka-player/dist/controls.css";

import { useLocale, useTranslations } from "next-intl";
import { type RefObject, useCallback, useEffect, useRef, useState } from "react";

import { ROUTES } from "@/const/routes";
import { playableCopy } from "@/features/music/api/local-copy-store";
import { fetchSavedProgress } from "@/features/music/api/saved-progress";
import { PlayerSwitch } from "@/features/music/components/player-switch";
import { SkipNotice } from "@/features/music/components/skip-notice";
import { useMediaSession } from "@/features/music/hooks/use-media-session";
import { useSaveProgress } from "@/features/music/hooks/use-save-progress";
import { useSkipSegments } from "@/features/music/hooks/use-skip-segments";
import type { SkipSegment } from "@/features/music/types/skip";
import type { Caption, Video } from "@/features/music/types/video";
import { audioOnlyChoice } from "@/features/music/utils/audio-only";
import { videoThumbnail } from "@/features/music/utils/paths";
import { resumeAt } from "@/features/music/utils/progress";

const captionUrl = (videoId: string, caption: Caption) =>
  `${ROUTES.musicStream}/companion/api/v1/captions/${videoId}?${new URLSearchParams({ label: caption.label })}`;

// No caption: an empty track, which the browser ignores
const trackProps = (videoId: string, caption: Caption | undefined) =>
  caption
    ? { src: captionUrl(videoId, caption), srcLang: caption.languageCode, label: caption.label }
    : {};

type Shaka = typeof import("shaka-player/dist/shaka-player.ui").default;
type Player = InstanceType<Shaka["Player"]>;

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
  const ui = new shaka.ui.Overlay(player, container, video);
  ui.getControls()?.getLocalization()?.changeLocale([locale]);
  // useMediaSession owns the lock screen; shaka's own would blank its artwork on every load
  ui.configure("mediaSession.enabled", false);
  return { player, ui };
};

// The page's one object URL for a Local Copy, replaced by the next load
let localUrl: string | null = null;

/** Loads the video's Local Copy if it has one (ADR 0011), else the stream; true for the copy. */
const loadVideo = async (
  player: Player,
  { videoId, captions }: Video,
  startAt: number,
  audioOnly: boolean,
) => {
  const copy = await playableCopy(videoId, audioOnly).catch(() => null);
  if (localUrl) URL.revokeObjectURL(localUrl);
  localUrl = copy && URL.createObjectURL(copy.file);
  await (copy && localUrl
    ? player.load(localUrl, startAt, copy.type)
    : player.load(`${ROUTES.musicStream}/api/manifest/dash/id/${videoId}`, startAt));
  // A caption that fails to load leaves the video playing without it
  await Promise.allSettled(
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
  return copy !== null;
};

// shaka rejects a load that a newer one replaced (a quick second switch); that is no failure
const LOAD_INTERRUPTED = 7000;
const failUnlessInterrupted = (fail: () => void) => (error: unknown) => {
  if ((error as { code?: unknown } | null)?.code !== LOAD_INTERRUPTED) fail();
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
      // shaka touches window on import, so it loads in the browser only
      const { default: shaka } = await import("shaka-player/dist/shaka-player.ui");
      if (cancelled || !container.current || !video.current) return;
      const created = createPlayer(shaka, container.current, video.current, locale);
      destroy = () => created.ui.destroy();
      await created.player.attach(video.current);
      created.player.configure("manifest.disableVideo", audioOnlyChoice.on);
      setPlayer(created.player);
    };
    start().catch(() => {
      if (!cancelled) fail(PLAYER_FAILED);
    });
    return () => {
      cancelled = true;
      setPlayer(null);
      void destroy?.();
    };
  }, [container, video, locale, fail]);
  return player;
};

/** Loads the video into the player, at the user's saved position. */
const useLoad = (
  video: RefObject<HTMLVideoElement | null>,
  player: Player | null,
  meta: Video,
  fail: Fail,
  setLocal: (local: boolean) => void,
) => {
  useEffect(() => {
    if (!player) return;
    // Rendered after the <video>, so its ref is set
    const element = video.current as HTMLVideoElement;
    let cancelled = false;
    // The video before plays on until this one loads; its position is not this one's Progress
    if (!element.paused) element.pause();
    // Without the saved position the video starts at 0
    fetchSavedProgress(meta.videoId)
      .then(async (saved) => {
        if (!cancelled)
          setLocal(await loadVideo(player, meta, resumeAt(saved), audioOnlyChoice.on));
      })
      .catch((error: unknown) => {
        if (!cancelled)
          failUnlessInterrupted(() => {
            fail(meta.videoId);
          })(error);
      });
    return () => {
      cancelled = true;
    };
  }, [video, player, meta, fail, setLocal]);
};

/** Audio-only mode: switching reloads the stream with or without its video, where the user is. */
const useAudioOnly = (
  player: Player | null,
  video: RefObject<HTMLVideoElement | null>,
  meta: Video,
  fail: Fail,
  setLocal: (local: boolean) => void,
) => {
  const [audioOnly, setAudioOnly] = useState(() => audioOnlyChoice.on);
  const switchAudioOnly = (on: boolean) => {
    const element = video.current;
    if (!player || !element) return;
    const paused = element.paused;
    setAudioOnly(on);
    audioOnlyChoice.on = on;
    player.configure("manifest.disableVideo", on);
    loadVideo(player, meta, element.currentTime, on)
      .then((local) => {
        setLocal(local);
        // autoPlay would start a video the user had paused
        if (paused) element.pause();
      })
      .catch(
        failUnlessInterrupted(() => {
          fail(meta.videoId);
        }),
      );
  };
  return [audioOnly, switchAudioOnly] as const;
};

/** Says the video plays from its Local Copy, not the stream. */
const FromDevice = ({ on }: { on: boolean }) => {
  const t = useTranslations();
  return on ? (
    <p className="mt-1 text-xs text-muted-foreground">{t("music.playingFromDevice")}</p>
  ) : null;
};

type Props = {
  video: Video;
  segments: SkipSegment[];
  /** Playing from a list: goes to the video after (1) or before (-1); false past an end */
  onSkip?: ((step: 1 | -1) => boolean) | undefined;
  /** Hands out the <video> while it is on the page, for controls elsewhere (the mini bar) */
  onElement?: (element: HTMLVideoElement | null) => void;
};

type Track = Parameters<typeof useMediaSession>[1];

/** The lock screen's controls, and Autoplay: the next video in the list when this one ends. */
const usePlaybackControls = (
  video: RefObject<HTMLVideoElement | null>,
  track: Track,
  onSkip: Props["onSkip"],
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
  const skip = onSkip ? stableSkip : undefined;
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
    // The thumbnail shows while loading, and in Audio-only mode in place of the picture
    <video ref={ref} autoPlay playsInline poster={poster} className="size-full">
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
  { videoId, title, author }: Video,
  onSkip: Props["onSkip"],
  onElement: Props["onElement"],
) => {
  // Larger for Now Playing, though YouTube pads it to 4:3 with black bars
  const artwork = videoThumbnail(videoId, "hqdefault");
  usePlaybackControls(video, { title, artist: author, artwork }, onSkip);
  useEffect(() => {
    onElement?.(video.current);
    return () => onElement?.(null);
  }, [video, onElement]);
};

type TrackProps = {
  video: RefObject<HTMLVideoElement | null>;
  player: Player | null;
  meta: Video;
  segments: SkipSegment[];
  fail: Fail;
  setLocal: (local: boolean) => void;
};

/**
 * One video in the lasting <video>: its load, its Progress and its Skip Segments. Keyed by the
 * video, so each video starts these afresh.
 */
const Track = ({ video, player, meta, segments, fail, setLocal }: TrackProps) => {
  const { videoId, title, author, authorId } = meta;
  useLoad(video, player, meta, fail, setLocal);
  useSaveProgress(video, videoId, { title, author, authorId });
  const { skipped, hold } = useSkipSegments(video, segments);
  return (
    skipped && <SkipNotice segment={skipped.segment} onJumpBack={skipped.jumpBack} onHold={hold} />
  );
};

/**
 * Plays a video through the stream proxy with shaka-player, or from its Local Copy. The <track>s serve the
 * browser's own fullscreen player (iOS); shaka's menu gets the same captions. A new video
 * loads into the same <video> and player.
 */
export const MusicPlayer = ({ video: meta, segments, onSkip, onElement }: Props) => {
  const { videoId, captions } = meta;
  const t = useTranslations();
  const locale = useLocale();
  const container = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState<string | null>(null);
  // Whether the video plays from its Local Copy
  const [local, setLocal] = useState(false);
  const player = useShakaPlayer(container, video, locale, setFailed);
  const thumbnail = videoThumbnail(videoId);
  useAroundPlayback(video, meta, onSkip, onElement);
  const [audioOnly, switchAudioOnly] = useAudioOnly(player, video, meta, setFailed, setLocal);
  const failedNow = failed === PLAYER_FAILED || failed === videoId;

  return (
    <>
      {failedNow && <p role="alert">{t("music.playbackFailed")}</p>}
      {/* Hidden, not removed: the next video plays in the same <video> */}
      <div hidden={failedNow}>
        <div
          ref={container}
          className="relative aspect-video w-full overflow-hidden rounded-md bg-black"
        >
          <CaptionedVideo ref={video} videoId={videoId} captions={captions} poster={thumbnail} />
          <Track
            key={videoId}
            video={video}
            player={player}
            meta={meta}
            segments={segments}
            fail={setFailed}
            setLocal={setLocal}
          />
        </div>
        <FromDevice on={local} />
        <PlayerSwitch label={t("music.audioOnly")} checked={audioOnly} onChange={switchAudioOnly} />
      </div>
    </>
  );
};
