"use client";

import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import {
  AppAudioPlayer,
  AppAudioPlayerNext,
  AppAudioPlayerPlay,
  AppAudioPlayerPrevious,
  AppAudioPlayerSeek,
  AppAudioPlayerTime,
} from "@/components/app-audio-player";
import { ROUTES } from "@/const/routes";
import { DownloadButtons } from "@/features/music/components/download-buttons";
import { LocalCopyButtons } from "@/features/music/components/local-copy-buttons";
import { MusicPlayer } from "@/features/music/components/music-player";
import {
  NextIcon,
  PauseIcon,
  PlayIcon,
  PreviousIcon,
} from "@/features/music/components/player-icons";
import { PlayerSwitch } from "@/features/music/components/player-switch";
import { PlaylistVideos } from "@/features/music/components/playlist-videos";
import { SubscribeButton } from "@/features/music/components/subscribe-button";
import { VideoDescription } from "@/features/music/components/video-description";
import { WatchLaterButton } from "@/features/music/components/watch-later-button";
import type { PlaybackList } from "@/features/music/types/playlist";
import type { SkipSegment } from "@/features/music/types/skip";
import type { Video } from "@/features/music/types/video";
import { FEED_LIST } from "@/features/music/utils/feed";
import type { AudioPlayerController } from "@/lib/hooks/use-audio-player";

type Props = {
  video: Video;
  segments: SkipSegment[];
  list: PlaybackList | null;
  controller: AudioPlayerController;
  /** Playing from a list: goes to the video after (1) or before (-1); false past an end */
  onSkip: ((step: 1 | -1) => boolean) | undefined;
  onElement: (element: HTMLVideoElement | null) => void;
  shuffle: { on: boolean; set: (on: boolean) => void } | null;
};

/** Seek bar, time, and previous, play and next (previous and next only from a list). */
const PlayerControls = ({ controller, onSkip }: Pick<Props, "controller" | "onSkip">) => {
  const t = useTranslations();
  return (
    <AppAudioPlayer
      player={controller}
      onPrevious={onSkip && (() => onSkip(-1))}
      onNext={onSkip && (() => onSkip(1))}
      className="mt-3 justify-center"
    >
      <div className="flex w-full items-center gap-2">
        <AppAudioPlayerTime />
        <AppAudioPlayerSeek />
        <AppAudioPlayerTime type="duration" />
      </div>
      <AppAudioPlayerPrevious aria-label={t("music.previous")}>
        <PreviousIcon />
      </AppAudioPlayerPrevious>
      <AppAudioPlayerPlay aria-label={t(controller.playing ? "music.pause" : "music.play")}>
        {controller.playing ? <PauseIcon /> : <PlayIcon />}
      </AppAudioPlayerPlay>
      <AppAudioPlayerNext aria-label={t("music.next")}>
        <NextIcon />
      </AppAudioPlayerNext>
    </AppAudioPlayer>
  );
};

/**
 * The full Playing view: the picture, title and channel, the controls, the list it plays
 * from, then Watch Later, Download and the description.
 */
export const PlayingView = ({
  video,
  segments,
  list,
  controller,
  onSkip,
  onElement,
  shuffle,
}: Props) => {
  const t = useTranslations();
  const format = useFormatter();
  return (
    <>
      <MusicPlayer video={video} segments={segments} onSkip={onSkip} onElement={onElement} />
      <h2 className="mt-3 text-lg font-semibold">{video.title}</h2>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          <Link
            href={`${ROUTES.musicChannel}/${video.authorId}`}
            className="font-medium text-foreground hover:underline"
          >
            {video.author}
          </Link>
          {" · "}
          {[
            format.dateTime(new Date(video.published * 1000), { dateStyle: "medium" }),
            t("music.views", { count: video.viewCount }),
          ].join(" · ")}
        </p>
        <SubscribeButton
          channel={{
            channelId: video.authorId,
            name: video.author,
            thumbnail: video.authorThumbnail,
          }}
        />
      </div>
      <PlayerControls controller={controller} onSkip={onSkip} />
      {shuffle && (
        <PlayerSwitch label={t("music.shuffle")} checked={shuffle.on} onChange={shuffle.set} />
      )}
      {list && (
        <section className="mt-6 grid gap-2">
          <h3 className="font-medium">
            {list.title ?? t(list.id === FEED_LIST ? "nav.feed" : "music.watchLaterTitle")}
          </h3>
          <PlaylistVideos list={list} current={video.videoId} />
        </section>
      )}
      <div className="mt-6 flex flex-wrap gap-2">
        <WatchLaterButton video={video} />
        <DownloadButtons videoId={video.videoId} />
        <LocalCopyButtons video={video} />
      </div>
      <div className="mt-4">
        <VideoDescription text={video.description} />
      </div>
    </>
  );
};
