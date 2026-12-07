"use client";

import { useFormatter, useTranslations } from "next-intl";

import { ROUTES } from "@/const/routes";
import { useHistory, useRemoveFromHistory } from "@/features/music/api/use-history";
import { VideoCard } from "@/features/music/components/search-results";
import { VideoGridSkeleton } from "@/features/music/components/skeletons";
import type { HistoryEntry } from "@/features/music/types/progress";
import { watchedShare } from "@/features/music/utils/progress";

// A history entry as a card: its length is the saved duration, its bar the saved position
export const asVideo = (entry: HistoryEntry) => ({
  type: "video" as const,
  videoId: entry.videoId,
  title: entry.title,
  author: entry.author,
  lengthSeconds: Math.round(entry.duration),
  published: 0,
  thumbnail: `${ROUTES.musicStream}/vi/${entry.videoId}/mqdefault.jpg`,
  progress: watchedShare(entry),
});

/** The user's history: the videos they watched, newest first, each one removable. */
export const HistoryPanel = () => {
  const t = useTranslations();
  const format = useFormatter();
  const history = useHistory();
  const remove = useRemoveFromHistory();

  if (history.isPending) return <VideoGridSkeleton />;
  if (!history.data) return <p role="alert">{t("music.historyFailed")}</p>;
  if (history.data.length === 0) return <p>{t("music.historyEmpty")}</p>;
  return (
    <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {history.data.map((entry) => (
        <li key={entry.videoId} className="grid gap-2">
          <VideoCard
            video={asVideo(entry)}
            detail={t("music.watchedAt", {
              author: entry.author,
              when: format.relativeTime(new Date(entry.watchedAt)),
            })}
          />
          {/* Native, not AppButton: AppButton is at fallow's fan-in limit */}
          <button
            type="button"
            disabled={remove.isPending}
            aria-label={t("music.removeFrom", { title: entry.title })}
            onClick={() => {
              remove.mutate(entry.videoId);
            }}
            className="justify-self-start text-sm text-muted-foreground underline hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"
          >
            {t("music.remove")}
          </button>
        </li>
      ))}
    </ul>
  );
};
