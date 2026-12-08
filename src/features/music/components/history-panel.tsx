"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

import { AppButton } from "@/components/app-button";
import { AppConfirm } from "@/components/app-confirm";
import { ROUTES } from "@/const/routes";
import { useHistory, useRemoveFromHistory } from "@/features/music/api/use-history";
import { LoadFailed } from "@/features/music/components/load-failed";
import { VideoCard } from "@/features/music/components/search-results";
import { VideoGridSkeleton } from "@/features/music/components/skeletons";
import type { HistoryEntry } from "@/features/music/types/progress";
import { watchedShare } from "@/features/music/utils/progress";
import { toastWhen } from "@/lib/toast";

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

/** One watched video, with its channel and when it was watched. */
const WatchedCard = ({ entry }: { entry: HistoryEntry }) => {
  const t = useTranslations();
  const format = useFormatter();
  return (
    <VideoCard
      video={asVideo(entry)}
      detail={t("music.watchedAt", {
        author: entry.author,
        when: format.relativeTime(new Date(entry.watchedAt)),
      })}
    />
  );
};

/** The user's history: the videos they watched, newest first, each one removable after asking. */
export const HistoryPanel = () => {
  const t = useTranslations();
  const history = useHistory();
  const remove = useRemoveFromHistory();
  const [asking, setAsking] = useState<HistoryEntry | null>(null);

  if (history.isPending) return <VideoGridSkeleton />;
  if (!history.data)
    return <LoadFailed message={t("music.historyFailed")} retry={history.refetch} />;
  if (history.data.length === 0) return <p>{t("music.historyEmpty")}</p>;
  return (
    <>
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {history.data.map((entry) => (
          <li key={entry.videoId} className="grid gap-2">
            <WatchedCard entry={entry} />
            <AppButton
              type="button"
              disabled={remove.isPending}
              aria-label={t("music.removeFrom", { title: entry.title })}
              onClick={() => {
                setAsking(entry);
              }}
              variant="ghost"
              className="justify-self-start text-muted-foreground underline"
            >
              {t("music.remove")}
            </AppButton>
          </li>
        ))}
      </ul>
      {asking && (
        <AppConfirm
          open
          onClose={() => {
            setAsking(null);
          }}
          onConfirm={() => {
            toastWhen(
              remove.mutateAsync(asking.videoId),
              t("toast.removedFromHistory"),
              t("toast.failed"),
            );
          }}
          title={t("music.removeFromTitle", { title: asking.title })}
          text={t("music.removeFromText")}
          confirmLabel={t("music.remove")}
          cancelLabel={t("nav.cancel")}
        />
      )}
    </>
  );
};
