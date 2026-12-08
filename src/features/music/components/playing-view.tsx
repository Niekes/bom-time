"use client";

import { RotateCcw, RotateCw, Shuffle, SkipBack, SkipForward } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";

import {
  AppAudioPlayer,
  AppAudioPlayerNext,
  AppAudioPlayerPrevious,
  AppAudioPlayerSeek,
  AppAudioPlayerSkipBack,
  AppAudioPlayerSkipForward,
  AppAudioPlayerTime,
} from "@/components/app-audio-player";
import { AppButton } from "@/components/app-button";
import { AppCard } from "@/components/app-card";
import { AppSkeleton } from "@/components/app-skeleton";
import { ROUTES } from "@/const/routes";
import { Cover } from "@/features/music/components/cover";
import { MusicPlayer } from "@/features/music/components/music-player";
import { PlayButton } from "@/features/music/components/play-button";
import { PlaylistVideos } from "@/features/music/components/playlist-videos";
import { SaveVideoButton } from "@/features/music/components/save-video-button";
import { VideoDescription } from "@/features/music/components/video-description";
import type { PlaybackList } from "@/features/music/types/playlist";
import type { SkipSegment } from "@/features/music/types/skip";
import type { Video } from "@/features/music/types/video";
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

// audiocn's buttons stay 32px (play 40px) to the eye; this widens what a thumb can hit to 44px
const TAP_AREA = "relative after:absolute after:-inset-1.5";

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
      className="col-start-3 justify-self-end rounded-full text-muted-foreground aria-pressed:text-primary"
    >
      <Shuffle className="size-5" />
    </AppButton>
  );
};

/**
 * audiocn's controls, centred: previous, back 10 seconds, play, forward 10 seconds and next, with
 * Shuffle (from a Playlist) at the right end where audiocn has the volume.
 */
const ButtonRow = ({ controller, shuffle }: Pick<Props, "controller" | "shuffle">) => {
  const t = useTranslations();
  return (
    // Side columns as wide as Shuffle (44px) keep the buttons in the middle with or without it
    <div className="grid grid-cols-[2.75rem_1fr_2.75rem] items-center [&_svg]:size-4">
      <div className="col-start-2 flex items-center justify-center gap-3">
        <AppAudioPlayerPrevious aria-label={t("music.previous")} className={TAP_AREA}>
          <SkipBack fill="currentColor" className="size-5" />
        </AppAudioPlayerPrevious>
        <AppAudioPlayerSkipBack aria-label={t("music.skipBack")} className={TAP_AREA}>
          <RotateCcw className="size-5" />
        </AppAudioPlayerSkipBack>
        <PlayButton controller={controller} className="relative after:absolute after:-inset-0.5" />
        <AppAudioPlayerSkipForward aria-label={t("music.skipForward")} className={TAP_AREA}>
          <RotateCw className="size-5" />
        </AppAudioPlayerSkipForward>
        <AppAudioPlayerNext aria-label={t("music.next")} className={TAP_AREA}>
          <SkipForward fill="currentColor" className="size-5" />
        </AppAudioPlayerNext>
      </div>
      {shuffle && <ShuffleButton shuffle={shuffle} />}
    </div>
  );
};

/** The title and channel; from a Local Copy only what it keeps, so no link and no heart. */
const Heading = ({ video, local }: { video: Video; local: boolean }) => (
  <>
    <div className="grid min-w-0 flex-1">
      <h2 className="truncate text-sm font-medium">{video.title}</h2>
      <p className="truncate text-xs text-muted-foreground">
        {local ? (
          video.author
        ) : (
          <Link href={`${ROUTES.musicChannel}/${video.authorId}`} className="hover:underline">
            {video.author}
          </Link>
        )}
      </p>
    </div>
    {!local && <SaveVideoButton video={video} />}
  </>
);

/** audiocn's first row: the cover as a small square, then the title, channel and heart. */
const TitleRow = ({
  videoId,
  video,
  local,
  onCover,
}: {
  videoId: string;
  video: Video | null;
  local: boolean;
  onCover: (videoId: string) => void;
}) => (
  <div className="flex items-center gap-3">
    <Cover videoId={videoId} sizes="48px" className="size-12 rounded-lg" onCover={onCover} />
    {video ? <Heading video={video} local={local} /> : <AppSkeleton className="h-9 flex-1" />}
  </div>
);

/**
 * The title row and the player, off screen but for its notices (failure, Skip Segment, playing
 * from the phone). Once the row's Cover has loaded, Now Playing shows it too.
 */
const TitleAndSound = ({
  videoId,
  video,
  local,
  ...player
}: Pick<
  Props,
  "videoId" | "video" | "segments" | "local" | "onSkip" | "onElement" | "onLoading"
>) => {
  // The video whose Cover has loaded
  const [covered, setCovered] = useState<string | null>(null);
  return (
    <>
      <TitleRow videoId={videoId} video={video} local={local} onCover={setCovered} />
      <MusicPlayer videoId={videoId} video={video} {...player} covered={covered === videoId} />
    </>
  );
};

/** Playlists with this video and the description: both need the server. */
const VideoActions = ({ video }: { video: Video }) => {
  const t = useTranslations();
  return (
    <>
      <div className="mt-6 flex flex-wrap gap-2">
        <AppButton variant="outline" asChild>
          <Link
            href={`${ROUTES.musicSearch}?${new URLSearchParams({ search: video.title, type: "playlist" })}`}
          >
            {t("music.findPlaylists")}
          </Link>
        </AppButton>
      </div>
      <div className="mt-4">
        <VideoDescription text={video.description} />
      </div>
    </>
  );
};

// The lists without a title of their own, named in the user's language: the phone's or the Favourites
const listName = (id: string) => (id === LOCAL_LIST ? "nav.onDevice" : "music.savedVideosTitle");

/**
 * The Playing View: audiocn's player card (ADR 0010) with the cover, title, channel and heart, the
 * seek bar between the times and the controls, without its volume; then the list it plays from and
 * the description. What needs the video's details shows once they are in.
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
      <AppAudioPlayer
        player={controller}
        onPrevious={onSkip && (() => onSkip(-1))}
        onNext={onSkip && (() => onSkip(1))}
        className="flex-col items-stretch rounded-xl border p-4"
      >
        <TitleAndSound
          videoId={videoId}
          video={video}
          segments={segments}
          local={local}
          onSkip={onSkip}
          onElement={onElement}
          onLoading={onLoading}
        />
        <div className="flex items-center gap-2">
          <AppAudioPlayerTime />
          <AppAudioPlayerSeek />
          <AppAudioPlayerTime type="remaining" />
        </div>
        <ButtonRow controller={controller} shuffle={shuffle} />
      </AppAudioPlayer>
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
