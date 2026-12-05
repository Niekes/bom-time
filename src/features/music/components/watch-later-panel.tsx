"use client";

import { useTranslations } from "next-intl";

import { AppButton } from "@/components/app-button";
import { ROUTES } from "@/const/routes";
import { useSetWatchLater, useWatchLater } from "@/features/music/api/use-watch-later";
import { VideoCard } from "@/features/music/components/search-results";
import { VideoGridSkeleton } from "@/features/music/components/skeletons";
import { WATCH_LATER_LIST } from "@/features/music/utils/paths";

/** The user's Watch Later list, newest saved first, each video removable; playing one plays on down the list. */
export const WatchLaterPanel = () => {
  const t = useTranslations();
  const list = useWatchLater();
  const setSaved = useSetWatchLater();

  if (list.isPending) return <VideoGridSkeleton />;
  if (!list.data) return <p role="alert">{t("music.watchLaterFailed")}</p>;
  if (list.data.length === 0) return <p>{t("music.watchLaterEmpty")}</p>;
  return (
    <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {list.data.map((entry) => (
        <li key={entry.videoId} className="grid gap-2">
          <VideoCard
            video={{
              ...entry,
              type: "video",
              published: 0,
              thumbnail: `${ROUTES.musicStream}/vi/${entry.videoId}/mqdefault.jpg`,
            }}
            detail={entry.author}
            list={WATCH_LATER_LIST}
          />
          <AppButton
            variant="ghost"
            size="sm"
            className="justify-self-start"
            disabled={setSaved.isPending}
            aria-label={t("music.removeFromWatchLater", { title: entry.title })}
            onClick={() => {
              setSaved.mutate({ ...entry, saved: false });
            }}
          >
            {t("music.remove")}
          </AppButton>
        </li>
      ))}
    </ul>
  );
};
