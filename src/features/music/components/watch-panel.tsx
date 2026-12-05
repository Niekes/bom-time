import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import { ROUTES } from "@/const/routes";
import { MusicPlayer } from "@/features/music/components/music-player";
import { VideoDescription } from "@/features/music/components/video-description";
import type { SkipSegment } from "@/features/music/types/skip";
import type { Video } from "@/features/music/types/video";

type Props = { video: Video; segments: SkipSegment[] };

/** The watch view: the player, then channel, date, views and the description. */
export const WatchPanel = ({ video, segments }: Props) => {
  const t = useTranslations();
  const format = useFormatter();
  return (
    <>
      <MusicPlayer videoId={video.videoId} captions={video.captions} segments={segments} />
      <p className="mt-3 text-sm text-muted-foreground">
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
      <div className="mt-4">
        <VideoDescription text={video.description} />
      </div>
    </>
  );
};
