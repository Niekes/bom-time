"use client";

import { RotateCcw, Shuffle, SkipBack, SkipForward } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";

import {
  AppAudioPlayer,
  AppAudioPlayerNext,
  AppAudioPlayerPrevious,
  AppAudioPlayerSeek,
  AppAudioPlayerSkipBack,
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
  /** The list's video ids in the order they play */
  order: string[];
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
      <Shuffle className="size-5" />
    </AppButton>
  );
};

// Previous and next: a primary ring and icon on no fill, so play stays the one filled circle
const RINGED_CIRCLE =
  "size-14 border-2 border-primary text-primary hover:bg-primary/10 active:bg-primary/10 [&_svg]:size-5";

/**
 * Back 10 seconds, previous, play, next and Shuffle (from a Playlist), spread across the width;
 * without Shuffle its place stays empty, so play stays in the middle.
 */
const ButtonRow = ({ controller, shuffle }: Pick<Props, "controller" | "shuffle">) => {
  const t = useTranslations();
  return (
    <div className="flex items-center justify-between">
      <AppAudioPlayerSkipBack aria-label={t("music.skipBack")} className="size-11 [&_svg]:size-5">
        <RotateCcw />
      </AppAudioPlayerSkipBack>
      <AppAudioPlayerPrevious aria-label={t("music.previous")} className={RINGED_CIRCLE}>
        <SkipBack fill="currentColor" />
      </AppAudioPlayerPrevious>
      <PlayButton controller={controller} className="size-18 [&_svg]:size-7" />
      <AppAudioPlayerNext aria-label={t("music.next")} className={RINGED_CIRCLE}>
        <SkipForward fill="currentColor" />
      </AppAudioPlayerNext>
      {shuffle ? <ShuffleButton shuffle={shuffle} /> : <span className="size-11" />}
    </div>
  );
};

/** The title and channel, centred; from a Local Copy only what it keeps, so no link. */
const Heading = ({ video, local }: { video: Video; local: boolean }) => (
  <div className="grid gap-1 text-center">
    <h2 className="line-clamp-2 text-2xl font-semibold">{video.title}</h2>
    <p className="truncate text-muted-foreground">
      {local ? (
        video.author
      ) : (
        <Link href={`${ROUTES.musicChannel}/${video.authorId}`} className="hover:underline">
          {video.author}
        </Link>
      )}
    </p>
  </div>
);

/** The Cover again, blurred and fading out, as a glow in its own colours behind the top. */
const Glow = ({ videoId }: { videoId: string }) => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute inset-x-0 -top-32 -z-10 h-144 overflow-hidden mask-b-from-30%"
  >
    <Cover
      videoId={videoId}
      sizes="64px"
      className="absolute inset-0 scale-125 opacity-40 blur-3xl"
    />
  </div>
);

/**
 * The large round Cover, title and channel, the seek bar with the times under it, the buttons,
 * and the player, off screen but for its notices (failure, Skip Segment, playing from the phone).
 * Once the Cover has loaded, Now Playing shows it too.
 */
const Player = ({
  videoId,
  video,
  local,
  controller,
  shuffle,
  ...player
}: Omit<Props, "list" | "order">) => {
  // The video whose Cover has loaded
  const [covered, setCovered] = useState<string | null>(null);
  return (
    <AppAudioPlayer
      player={controller}
      onPrevious={player.onSkip && (() => player.onSkip?.(-1))}
      onNext={player.onSkip && (() => player.onSkip?.(1))}
      className="flex-col items-stretch gap-6 pt-6"
    >
      <Cover
        videoId={videoId}
        sizes="(min-width: 48rem) 32rem, 65vw"
        className="mx-auto aspect-square w-[65%] max-w-80 rounded-full"
        onCover={setCovered}
      />
      {video ? <Heading video={video} local={local} /> : <AppSkeleton className="h-14" />}
      <div className="grid grid-cols-2 gap-y-1">
        <AppAudioPlayerSeek className="col-span-2" />
        <AppAudioPlayerTime className="text-start" />
        <AppAudioPlayerTime type="duration" className="justify-self-end" />
      </div>
      <ButtonRow controller={controller} shuffle={shuffle} />
      <MusicPlayer videoId={videoId} video={video} {...player} covered={covered === videoId} />
    </AppAudioPlayer>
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
 * The Playing View (ADR 0010): a glow of the Cover behind the large round Cover, title and channel,
 * audiocn's seek bar, times and controls without its card; then the list it plays from in a card,
 * in the order it plays, and the description. What needs the video's details shows once they are in.
 */
export const PlayingView = ({ list, order, ...props }: Props) => {
  const t = useTranslations();
  const { videoId, video, local, controller } = props;
  return (
    <>
      <Glow videoId={videoId} />
      <Player {...props} />
      {list && (
        <section className="mt-6">
          <AppCard>
            <h3 className="mb-2 font-medium">{list.title ?? t(listName(list.id))}</h3>
            <PlaylistVideos
              list={list}
              order={order}
              current={videoId}
              playing={controller.playing}
            />
          </AppCard>
        </section>
      )}
      {video && !local && <VideoActions video={video} />}
    </>
  );
};
