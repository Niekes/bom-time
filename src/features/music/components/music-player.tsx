"use client";

import "shaka-player/dist/controls.css";

import { useLatest } from "ahooks";
import { useLocale, useTranslations } from "next-intl";
import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { ROUTES } from "@/const/routes";
import { keptProgress } from "@/features/music/api/kept-progress";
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

/**
 * Loads the video's Local Copy if it has one (ADR 0011), else the stream; true for the copy.
 * Needs only the id, so it starts while the video's details are still loading.
 */
const loadVideo = async (player: Player, videoId: string, startAt: number, audioOnly: boolean) => {
  const copy = await playableCopy(videoId, audioOnly).catch(() => null);
  if (localUrl) URL.revokeObjectURL(localUrl);
  localUrl = copy && URL.createObjectURL(copy.file);
  await (copy && localUrl
    ? player.load(localUrl, startAt, copy.type)
    : player.load(`${ROUTES.musicStream}/api/manifest/dash/id/${videoId}`, startAt));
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
      void destroy?.();
    };
  }, [container, video, locale, fail]);
  return player;
};

/** The last video loaded, and how often: each load drops the captions. */
type Loads = { videoId: string; count: number };

/**
 * Whether the stream leaves out the picture: in Audio-only mode, and while the full view is
 * closed, where nobody sees it. `apply` sets it before a load and remembers what it set.
 */
type VideoTrack = { apply: (player: Player) => void; applied: RefObject<boolean> };

/** What a load reports: its failure, that it is done, and whether it plays the Local Copy. */
type Loading = {
  fail: Fail;
  loaded: (videoId: string) => void;
  setLocal: (local: boolean) => void;
};

/** Loads the video into the player, at the user's saved position. */
const useLoad = (
  video: RefObject<HTMLVideoElement | null>,
  player: Player | null,
  videoId: string,
  { fail, loaded, setLocal, track }: Loading & { track: VideoTrack },
) => {
  useEffect(() => {
    if (!player) return;
    // Rendered after the <video>, so its ref is set
    const element = video.current as HTMLVideoElement;
    let cancelled = false;
    // The video before plays on until this one loads; its position is not this one's Progress
    if (!element.paused) element.pause();
    // Without the saved position the video starts at 0; Offline, the one kept on the phone
    fetchSavedProgress(videoId)
      .then(async (saved) => saved ?? (await keptProgress(videoId).catch(() => null)))
      .then((saved) => {
        if (cancelled) return;
        track.apply(player);
        return loadVideo(player, videoId, resumeAt(saved), track.applied.current);
      })
      .then((local) => {
        if (cancelled) return;
        setLocal(local === true);
        loaded(videoId);
      })
      .catch((error: unknown) => {
        if (!cancelled)
          failUnlessInterrupted(() => {
            fail(videoId);
          })(error);
      });
    return () => {
      cancelled = true;
    };
  }, [video, player, videoId, fail, loaded, setLocal, track]);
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

/** Sets the stream's picture on or off before each load, as the latest render wants it. */
const useVideoTrack = (leaveOut: boolean): VideoTrack => {
  const wanted = useLatest(leaveOut);
  const applied = useRef(leaveOut);
  const apply = useCallback(
    (player: Player) => {
      applied.current = wanted.current;
      player.configure("manifest.disableVideo", applied.current);
    },
    [wanted],
  );
  return useMemo(() => ({ apply, applied }), [apply]);
};

/**
 * Audio-only mode, and no picture while the full view is closed: a change reloads the loaded
 * stream with or without its picture, where the user is.
 */
const useAudioOnly = (
  player: Player | null,
  video: RefObject<HTMLVideoElement | null>,
  { videoId, open, loads }: { videoId: string; open: boolean; loads: Loads },
  { fail, loaded, setLocal }: Loading,
) => {
  const [audioOnly, setAudioOnly] = useState(() => audioOnlyChoice.on);
  const leaveOut = audioOnly || !open;
  const track = useVideoTrack(leaveOut);
  useEffect(() => {
    const element = video.current;
    // Reloads to add the picture, or to drop it when the user turns Audio-only on. A closing
    // view keeps it until the next video, rather than break the sound to save the download
    const reload = track.applied.current !== leaveOut && (!leaveOut || audioOnly);
    // Before its first load, the video loads as wanted anyway
    if (!player || !element || loads.videoId !== videoId || !reload) return;
    const paused = element.paused;
    track.apply(player);
    loadVideo(player, videoId, element.currentTime, track.applied.current)
      .then((local) => {
        setLocal(local);
        // autoPlay would start a video the user had paused
        if (paused) element.pause();
        loaded(videoId);
      })
      .catch(
        failUnlessInterrupted(() => {
          fail(videoId);
        }),
      );
  }, [player, video, videoId, loads, leaveOut, audioOnly, track, fail, loaded, setLocal]);
  const switchAudioOnly = (on: boolean) => {
    setAudioOnly(on);
    audioOnlyChoice.on = on;
  };
  return { audioOnly, switchAudioOnly, track };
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
  /** Whether the full view shows the picture; closed, the stream leaves it out */
  open?: boolean;
  segments: SkipSegment[];
  /** Playing from a list: goes to the video after (1) or before (-1); false past an end */
  onSkip?: ((step: 1 | -1) => boolean) | undefined;
  /** Hands out the <video> while it is on the page, for controls elsewhere (the mini bar) */
  onElement?: ((element: HTMLVideoElement | null) => void) | undefined;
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
  videoId: string,
  meta: Video | null,
  { onSkip, onElement }: Pick<Props, "onSkip" | "onElement">,
) => {
  // Larger for Now Playing, though YouTube pads it to 4:3 with black bars
  const artwork = videoThumbnail(videoId, "hqdefault");
  usePlaybackControls(
    video,
    { title: meta?.title ?? "", artist: meta?.author ?? "", artwork },
    onSkip,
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

/** Counts the stream's loads, for what each load drops (captions, the picture's setting). */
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
 * The stream in the lasting player: its loads, captions, picture setting and failure. `load`
 * is what each video's Track needs to load into it.
 */
const useStream = (
  container: RefObject<HTMLDivElement | null>,
  video: RefObject<HTMLVideoElement | null>,
  { videoId, meta, open }: { videoId: string; meta: Video | null; open: boolean },
) => {
  const locale = useLocale();
  const [failed, setFailed] = useState<string | null>(null);
  // Whether the video plays from its Local Copy
  const [local, setLocal] = useState(false);
  const player = useShakaPlayer(container, video, locale, setFailed);
  const { loads, loaded } = useLoads();
  useCaptions(player, videoId, meta?.captions, loads);
  const loading = { fail: setFailed, loaded, setLocal };
  const audio = useAudioOnly(player, video, { videoId, open, loads }, loading);
  return {
    player,
    audio,
    local,
    load: { ...loading, track: audio.track },
    showsFailure: failedNow(failed, videoId, meta),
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
  open = true,
  onSkip,
  onElement,
}: Props) => {
  const t = useTranslations();
  const container = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const { player, audio, local, load, showsFailure } = useStream(container, video, {
    videoId,
    meta,
    open,
  });
  useAroundPlayback(video, videoId, meta, { onSkip, onElement });

  return (
    <>
      {showsFailure && <p role="alert">{t("music.playbackFailed")}</p>}
      {/* Hidden, not removed: the next video plays in the same <video> */}
      <div hidden={showsFailure}>
        <div
          ref={container}
          className="relative aspect-video w-full overflow-hidden rounded-md bg-black"
        >
          <CaptionedVideo
            ref={video}
            videoId={videoId}
            captions={meta?.captions ?? NO_CAPTIONS}
            poster={videoThumbnail(videoId)}
          />
          <Track
            key={videoId}
            video={video}
            player={player}
            videoId={videoId}
            meta={meta}
            segments={segments}
            load={load}
          />
        </div>
        <FromDevice on={local} />
        <PlayerSwitch
          label={t("music.audioOnly")}
          checked={audio.audioOnly}
          onChange={audio.switchAudioOnly}
        />
      </div>
    </>
  );
};
