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
import { AppButton } from "@/components/app-button";
import { AppSkeleton } from "@/components/app-skeleton";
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
import { LOCAL_LIST } from "@/features/music/utils/offline";
import type { AudioPlayerController } from "@/lib/hooks/use-audio-player";

type Props = {
  videoId: string;
  /** The video's details, null while they load: the player starts without them */
  video: Video | null;
  /** Whether the full view is open, so the player shows the picture */
  open: boolean;
  segments: SkipSegment[];
  /** Played from what a Local Copy keeps (Offline): no channel link, no buttons that need the server */
  local: boolean;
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

/** The title, channel, date, views and Subscribe. */
const VideoHeading = ({ video }: { video: Video }) => {
  const t = useTranslations();
  const format = useFormatter();
  return (
    <>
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
    </>
  );
};

/** The title and channel; from a Local Copy only what it keeps; a placeholder while loading. */
const Heading = ({ video, local }: { video: Video | null; local: boolean }) => {
  if (!video) return <AppSkeleton className="mt-3 h-12 w-full" />;
  if (!local) return <VideoHeading video={video} />;
  return (
    <>
      <h2 className="mt-3 text-lg font-semibold">{video.title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{video.author}</p>
    </>
  );
};

/** Watch Later, Download, Local Copies and the description: all need the server. */
const VideoActions = ({ video }: { video: Video }) => {
  const t = useTranslations();
  return (
    <>
      <div className="mt-6 flex flex-wrap gap-2">
        <WatchLaterButton video={video} />
        <AppButton variant="outline" size="sm" asChild>
          <Link
            href={`${ROUTES.musicSearch}?${new URLSearchParams({ search: video.title, type: "playlist" })}`}
          >
            {t("music.findPlaylists")}
          </Link>
        </AppButton>
        <DownloadButtons videoId={video.videoId} />
        <LocalCopyButtons video={video} />
      </div>
      <div className="mt-4">
        <VideoDescription text={video.description} />
      </div>
    </>
  );
};

// The lists without a title of their own, named in the user's language
const LIST_NAMES = {
  [FEED_LIST]: "nav.feed",
  [LOCAL_LIST]: "nav.onDevice",
} as const;
const listName = (id: string) =>
  id in LIST_NAMES ? LIST_NAMES[id as keyof typeof LIST_NAMES] : "music.watchLaterTitle";

/**
 * The full Playing view: the picture, title and channel, the controls, the list it plays
 * from, then Watch Later, Download and the description. What needs the video's details
 * shows once they are in.
 */
export const PlayingView = ({
  videoId,
  video,
  open,
  segments,
  local,
  list,
  controller,
  onSkip,
  onElement,
  shuffle,
}: Props) => {
  const t = useTranslations();
  return (
    <>
      <MusicPlayer
        videoId={videoId}
        video={video}
        open={open}
        segments={segments}
        onSkip={onSkip}
        onElement={onElement}
      />
      <Heading video={video} local={local} />
      <PlayerControls controller={controller} onSkip={onSkip} />
      {shuffle && (
        <PlayerSwitch label={t("music.shuffle")} checked={shuffle.on} onChange={shuffle.set} />
      )}
      {list && (
        <section className="mt-6 grid gap-2">
          <h3 className="font-medium">{list.title ?? t(listName(list.id))}</h3>
          <PlaylistVideos list={list} current={videoId} />
        </section>
      )}
      {video && !local && <VideoActions video={video} />}
    </>
  );
};
