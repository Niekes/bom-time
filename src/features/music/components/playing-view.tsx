"use client";

import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import {
  AppAudioPlayer,
  AppAudioPlayerNext,
  AppAudioPlayerPrevious,
  AppAudioPlayerSeek,
  AppAudioPlayerTime,
} from "@/components/app-audio-player";
import { AppButton } from "@/components/app-button";
import { AppCard } from "@/components/app-card";
import { AppSkeleton } from "@/components/app-skeleton";
import { ROUTES } from "@/const/routes";
import { DownloadButtons } from "@/features/music/components/download-buttons";
import { LocalCopyButtons } from "@/features/music/components/local-copy-buttons";
import { MusicPlayer } from "@/features/music/components/music-player";
import { PlayButton } from "@/features/music/components/play-button";
import { NextIcon, PreviousIcon, ShuffleIcon } from "@/features/music/components/player-icons";
import { PlaylistVideos } from "@/features/music/components/playlist-videos";
import { SaveVideoButton } from "@/features/music/components/save-video-button";
import { SubscribeButton } from "@/features/music/components/subscribe-button";
import { VideoDescription } from "@/features/music/components/video-description";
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
  segments: SkipSegment[];
  /** Played from what a Local Copy keeps (Offline): no channel link, no buttons that need the server */
  local: boolean;
  list: PlaybackList | null;
  controller: AudioPlayerController;
  /** Playing from a list: goes to the video after (1) or before (-1); false past an end */
  onSkip: ((step: 1 | -1) => boolean) | undefined;
  onElement: (element: HTMLVideoElement | null) => void;
  onLoading: (loading: boolean) => void;
  shuffle: { on: boolean; set: (on: boolean) => void } | null;
};

/** Shuffle on or off, in the primary colour while on. */
const ShuffleButton = ({ shuffle }: { shuffle: NonNullable<Props["shuffle"]> }) => {
  const t = useTranslations();
  return (
    <AppButton
      variant="ghost"
      size="icon"
      aria-label={t("music.shuffle")}
      aria-pressed={shuffle.on}
      onClick={() => {
        shuffle.set(!shuffle.on);
      }}
      className="rounded-full text-muted-foreground aria-pressed:text-primary"
    >
      <ShuffleIcon />
    </AppButton>
  );
};

/** Previous, play and next, with Shuffle (from a Playlist) on the left; play stays in the middle. */
const ButtonRow = ({ controller, shuffle }: Pick<Props, "controller" | "shuffle">) => {
  const t = useTranslations();
  return (
    // An empty third column as wide as Shuffle's keeps play in the middle
    <div className="grid w-full grid-cols-[2.75rem_1fr_2.75rem] items-center">
      {shuffle && <ShuffleButton shuffle={shuffle} />}
      {/* Play is larger here than in the Mini Bar: 56px, its icon 24px */}
      <div className="col-start-2 flex items-center justify-center gap-4 **:data-[slot=audio-player-play]:size-14 [&_[data-slot=audio-player-play]_svg]:size-6">
        <AppAudioPlayerPrevious aria-label={t("music.previous")} className="size-11">
          <PreviousIcon />
        </AppAudioPlayerPrevious>
        <PlayButton controller={controller} />
        <AppAudioPlayerNext aria-label={t("music.next")} className="size-11">
          <NextIcon />
        </AppAudioPlayerNext>
      </div>
    </div>
  );
};

type ControlsProps = Pick<Props, "controller" | "onSkip" | "shuffle">;

/**
 * Laid out like audiocn's Music Player block: the seek bar, time played and left beneath it, then
 * the buttons (previous and next only from a list).
 */
const PlayerControls = ({ controller, onSkip, shuffle }: ControlsProps) => (
  <AppAudioPlayer
    player={controller}
    onPrevious={onSkip && (() => onSkip(-1))}
    onNext={onSkip && (() => onSkip(1))}
    className="mt-4"
  >
    <AppAudioPlayerSeek className="w-full" />
    <div className="flex w-full justify-between">
      <AppAudioPlayerTime />
      <AppAudioPlayerTime type="remaining" />
    </div>
    <ButtonRow controller={controller} shuffle={shuffle} />
  </AppAudioPlayer>
);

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

/** Saved Videos, Download, Local Copies and the description: all need the server. */
const VideoActions = ({ video }: { video: Video }) => {
  const t = useTranslations();
  return (
    <>
      <div className="mt-6 flex flex-wrap gap-2">
        <SaveVideoButton video={video} />
        <AppButton variant="outline" asChild>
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
  id in LIST_NAMES ? LIST_NAMES[id as keyof typeof LIST_NAMES] : "music.savedVideosTitle";

/**
 * The Playing View: a card with the cover, title and channel and the controls, then the list it
 * plays from, Saved Videos, Download and the description. What needs the video's details shows
 * once they are in.
 */
export const PlayingView = ({
  videoId,
  video,
  segments,
  local,
  list,
  controller,
  onSkip,
  onElement,
  onLoading,
  shuffle,
}: Props) => {
  const t = useTranslations();
  return (
    <>
      <AppCard>
        <MusicPlayer
          videoId={videoId}
          video={video}
          segments={segments}
          onSkip={onSkip}
          onElement={onElement}
          onLoading={onLoading}
        />
        <Heading video={video} local={local} />
        <PlayerControls controller={controller} onSkip={onSkip} shuffle={shuffle} />
      </AppCard>
      {list && (
        <section className="grid gap-2">
          <h3 className="font-medium">{list.title ?? t(listName(list.id))}</h3>
          <AppCard>
            <PlaylistVideos list={list} current={videoId} />
          </AppCard>
        </section>
      )}
      {video && !local && <VideoActions video={video} />}
    </>
  );
};
