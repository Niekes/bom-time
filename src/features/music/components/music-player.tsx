"use client";

import "shaka-player/dist/controls.css";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { ROUTES } from "@/const/routes";
import { SkipNotice } from "@/features/music/components/skip-notice";
import { useSkipSegments } from "@/features/music/hooks/use-skip-segments";
import type { SkipSegment } from "@/features/music/types/skip";
import type { Caption } from "@/features/music/types/video";

const captionUrl = (videoId: string, caption: Caption) =>
  `${ROUTES.musicStream}/companion/api/v1/captions/${videoId}?${new URLSearchParams({ label: caption.label })}`;

// No caption: an empty track, which the browser ignores
const trackProps = (videoId: string, caption: Caption | undefined) =>
  caption
    ? { src: captionUrl(videoId, caption), srcLang: caption.languageCode, label: caption.label }
    : {};

type Shaka = typeof import("shaka-player/dist/shaka-player.ui").default;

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

const loadVideo = async (
  player: InstanceType<Shaka["Player"]>,
  video: HTMLVideoElement,
  videoId: string,
  captions: Caption[],
) => {
  await player.attach(video);
  await player.load(`${ROUTES.musicStream}/api/manifest/dash/id/${videoId}`);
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

type Props = { videoId: string; captions: Caption[]; segments: SkipSegment[] };

/**
 * Plays a video through the stream proxy with shaka-player. The <track>s serve the
 * browser's own fullscreen player (iOS); shaka's menu gets the same captions.
 */
export const MusicPlayer = ({ videoId, captions, segments }: Props) => {
  const t = useTranslations();
  const locale = useLocale();
  const container = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const { skipped, hold } = useSkipSegments(video, segments);

  useEffect(() => {
    let destroy: (() => Promise<unknown>) | undefined;
    let cancelled = false;
    const start = async () => {
      // shaka touches window on import, so it loads in the browser only
      const { default: shaka } = await import("shaka-player/dist/shaka-player.ui");
      if (cancelled || !container.current || !video.current) return;
      const { player, ui } = createPlayer(shaka, container.current, video.current, locale);
      destroy = () => ui.destroy();
      await loadVideo(player, video.current, videoId, captions);
    };
    start().catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
      void destroy?.();
    };
  }, [videoId, captions, locale]);

  const [first, ...rest] = captions;
  if (failed) return <p role="alert">{t("music.playbackFailed")}</p>;
  return (
    <div
      ref={container}
      className="relative aspect-video w-full overflow-hidden rounded-md bg-black"
    >
      <video ref={video} autoPlay playsInline className="size-full">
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
  );
};
