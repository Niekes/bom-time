import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import { ROUTES } from "@/const/routes";
import { DownloadButtons } from "@/features/music/components/download-buttons";
import { ListPlayer } from "@/features/music/components/list-player";
import { MusicPlayer } from "@/features/music/components/music-player";
import { PlaylistVideos } from "@/features/music/components/playlist-videos";
import { SubscribeButton } from "@/features/music/components/subscribe-button";
import { VideoDescription } from "@/features/music/components/video-description";
import { WatchLaterButton } from "@/features/music/components/watch-later-button";
import type { PlaybackList } from "@/features/music/types/playlist";
import type { SkipSegment } from "@/features/music/types/skip";
import type { Video } from "@/features/music/types/video";

type Props = { video: Video; segments: SkipSegment[]; list: PlaybackList | null };

/**
 * The watch view: the player, then channel, date, views and the description; played from a
 * list, the list follows.
 */
export const WatchPanel = ({ video, segments, list }: Props) => {
  const t = useTranslations();
  const format = useFormatter();
  return (
    <>
      {list ? (
        <ListPlayer video={video} segments={segments} list={list} />
      ) : (
        <MusicPlayer video={video} segments={segments} />
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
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
        <div className="flex flex-wrap gap-2">
          <WatchLaterButton video={video} />
          <SubscribeButton
            channel={{
              channelId: video.authorId,
              name: video.author,
              thumbnail: video.authorThumbnail,
            }}
          />
          <DownloadButtons videoId={video.videoId} />
        </div>
      </div>
      <div className="mt-4">
        <VideoDescription text={video.description} />
      </div>
      {list && (
        <section className="mt-6 grid gap-2">
          <h2 className="font-medium">{list.title ?? t("music.watchLaterTitle")}</h2>
          <PlaylistVideos list={list} current={video.videoId} />
        </section>
      )}
    </>
  );
};
