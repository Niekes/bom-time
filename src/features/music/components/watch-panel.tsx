import { useFormatter, useTranslations } from "next-intl";

import { MusicPlayer } from "@/features/music/components/music-player";
import { VideoDescription } from "@/features/music/components/video-description";
import type { Video } from "@/features/music/types/video";

/** The watch view: the player, then channel, date, views and the description. */
export const WatchPanel = ({ video }: { video: Video }) => {
  const t = useTranslations();
  const format = useFormatter();
  return (
    <>
      <MusicPlayer videoId={video.videoId} captions={video.captions} />
      <p className="mt-3 text-sm text-muted-foreground">
        {[
          video.author,
          format.dateTime(new Date(video.published * 1000), { dateStyle: "medium" }),
          t("music.views", { count: video.viewCount }),
        ].join(" · ")}
      </p>
      <div className="mt-4">
        <VideoDescription text={video.description} />
      </div>
    </>
  );
};
