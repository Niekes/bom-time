"use client";

import "shaka-player/dist/controls.css";

import { useLocale, useTranslations } from "next-intl";
import { type RefObject, useEffect, useRef, useState } from "react";

import { ROUTES } from "@/const/routes";
import { fetchSavedProgress } from "@/features/music/api/saved-progress";
import { AudioOnlySwitch } from "@/features/music/components/audio-only-switch";
import { SkipNotice } from "@/features/music/components/skip-notice";
import { useMediaSession } from "@/features/music/hooks/use-media-session";
import { useSaveProgress } from "@/features/music/hooks/use-save-progress";
import { useSkipSegments } from "@/features/music/hooks/use-skip-segments";
import type { SkipSegment } from "@/features/music/types/skip";
import type { Caption, Video } from "@/features/music/types/video";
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
  return { player, ui };
};

const loadVideo = async (player: Player, { videoId, captions }: Video, startAt: number) => {
  await player.load(`${ROUTES.musicStream}/api/manifest/dash/id/${videoId}`, startAt);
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
};

// shaka rejects a load that a newer one replaced (a quick second switch); that is no failure
const LOAD_INTERRUPTED = 7000;
const failUnlessInterrupted = (fail: (failed: boolean) => void) => (error: unknown) => {
  if ((error as { code?: unknown } | null)?.code !== LOAD_INTERRUPTED) fail(true);
};

/** Starts shaka on the video, at the user's saved position, and tears it down on leaving. */
const useShakaPlayer = (
  container: RefObject<HTMLDivElement | null>,
  video: RefObject<HTMLVideoElement | null>,
  meta: Video,
  locale: string,
  fail: (failed: boolean) => void,
) => {
  const player = useRef<Player | null>(null);
  useEffect(() => {
    let destroy: (() => Promise<unknown>) | undefined;
    let cancelled = false;
    const start = async () => {
      const [{ default: shaka }, saved] = await Promise.all([
        // shaka touches window on import, so it loads in the browser only
        import("shaka-player/dist/shaka-player.ui"),
        // Without the saved position the video starts at 0
        fetchSavedProgress(meta.videoId),
      ]);
      if (cancelled || !container.current || !video.current) return;
      const created = createPlayer(shaka, container.current, video.current, locale);
      destroy = () => created.ui.destroy();
      await created.player.attach(video.current);
      player.current = created.player;
      await loadVideo(created.player, meta, resumeAt(saved));
    };
    start().catch((error: unknown) => {
      if (!cancelled) failUnlessInterrupted(fail)(error);
    });
    return () => {
      cancelled = true;
      player.current = null;
      void destroy?.();
    };
  }, [container, video, meta, locale, fail]);
  return player;
};

/** Audio-only mode: switching reloads the stream with or without its video, where the user is. */
const useAudioOnly = (
  player: RefObject<Player | null>,
  video: RefObject<HTMLVideoElement | null>,
  meta: Video,
  fail: (failed: boolean) => void,
) => {
  const [audioOnly, setAudioOnly] = useState(false);
  const switchAudioOnly = (on: boolean) => {
    const element = video.current;
    if (!player.current || !element) return;
    const paused = element.paused;
    setAudioOnly(on);
    player.current.configure("manifest.disableVideo", on);
    loadVideo(player.current, meta, element.currentTime)
      .then(() => {
        // autoPlay would start a video the user had paused
        if (paused) element.pause();
      })
      .catch(failUnlessInterrupted(fail));
  };
  return [audioOnly, switchAudioOnly] as const;
};

type Props = { video: Video; segments: SkipSegment[] };

/**
 * Plays a video through the stream proxy with shaka-player. The <track>s serve the
 * browser's own fullscreen player (iOS); shaka's menu gets the same captions.
 */
export const MusicPlayer = ({ video: meta, segments }: Props) => {
  const { videoId, captions, title, author, authorId } = meta;
  const t = useTranslations();
  const locale = useLocale();
  const container = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const player = useShakaPlayer(container, video, meta, locale, setFailed);
  const { skipped, hold } = useSkipSegments(video, segments);
  useSaveProgress(video, videoId, { title, author, authorId });
  const thumbnail = `${ROUTES.musicStream}/vi/${videoId}/mqdefault.jpg`;
  // Larger for Now Playing, though YouTube pads it to 4:3 with black bars
  const artwork = `${ROUTES.musicStream}/vi/${videoId}/hqdefault.jpg`;
  useMediaSession(video, { title, artist: author, artwork });

  const [audioOnly, switchAudioOnly] = useAudioOnly(player, video, meta, setFailed);

  const [first, ...rest] = captions;
  if (failed) return <p role="alert">{t("music.playbackFailed")}</p>;
  return (
    <>
      <div
        ref={container}
        className="relative aspect-video w-full overflow-hidden rounded-md bg-black"
      >
        {/* The thumbnail shows while loading, and in Audio-only mode in place of the picture */}
        <video ref={video} autoPlay playsInline poster={thumbnail} className="size-full">
          {/* Written out, not mapped: the a11y lint only sees a literal captions <track> */}
          <track kind="captions" {...trackProps(videoId, first)} />
          {rest.map((caption) => (
            <track key={caption.label} kind="captions" {...trackProps(videoId, caption)} />
          ))}
        </video>
        {skipped && (
          <SkipNotice segment={skipped.segment} onJumpBack={skipped.jumpBack} onHold={hold} />
        )}
      </div>
      <AudioOnlySwitch checked={audioOnly} onChange={switchAudioOnly} />
    </>
  );
};
