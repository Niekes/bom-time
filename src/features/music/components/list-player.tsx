"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";

import { MusicPlayer } from "@/features/music/components/music-player";
import { PlayerSwitch } from "@/features/music/components/player-switch";
import { usePlayQueue } from "@/features/music/hooks/use-play-queue";
import type { PlaybackList } from "@/features/music/types/playlist";
import type { SkipSegment } from "@/features/music/types/skip";
import type { Video } from "@/features/music/types/video";
import { watchPath } from "@/features/music/utils/paths";

type Props = { video: Video; segments: SkipSegment[]; list: PlaybackList };

/** The player for a video played from a list: Autoplay, next and previous, and Shuffle. */
export const ListPlayer = ({ video, segments, list }: Props) => {
  const t = useTranslations();
  const router = useRouter();
  const queue = usePlayQueue(list, video.videoId);
  const onSkip = (step: 1 | -1) => {
    const next = queue.skip(step);
    if (next) router.push(watchPath(next, list.id));
    return next !== null;
  };
  return (
    <>
      <MusicPlayer video={video} segments={segments} onSkip={onSkip} />
      {list.shuffles && (
        <PlayerSwitch
          label={t("music.shuffle")}
          checked={queue.shuffle}
          onChange={queue.setShuffle}
        />
      )}
    </>
  );
};

/** A video in a list that cannot be played: Autoplay goes on to the next one without asking. */
export const SkipUnplayable = ({ videoId, list }: { videoId: string; list: PlaybackList }) => {
  const router = useRouter();
  const { skip } = usePlayQueue(list, videoId);
  // skip is new each render: go on once only
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const next = skip(1);
    if (next) router.replace(watchPath(next, list.id));
  }, [skip, router, list.id]);
  return null;
};
