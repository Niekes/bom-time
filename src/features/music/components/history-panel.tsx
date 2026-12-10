"use client";

import { X } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

import { AppButton } from "@/components/app-button";
import { AppConfirm } from "@/components/app-confirm";
import { useHistory, useRemoveFromHistory } from "@/features/music/api/use-history";
import { LoadFailed } from "@/features/music/components/load-failed";
import { PlaylistVideos } from "@/features/music/components/playlist-videos";
import { ListSkeleton } from "@/features/music/components/skeletons";
import type { HistoryEntry } from "@/features/music/types/progress";
import { toastWhen } from "@/lib/toast";

/** Removes the entry from the history, after asking. */
const RemoveButton = ({ entry }: { entry: HistoryEntry }) => {
  const t = useTranslations();
  const remove = useRemoveFromHistory();
  const [asking, setAsking] = useState(false);
  return (
    <>
      <AppButton
        type="button"
        variant="ghost"
        size="icon"
        disabled={remove.isPending}
        aria-label={t("music.removeFrom", { title: entry.title })}
        onClick={() => {
          setAsking(true);
        }}
        className="text-muted-foreground"
      >
        <X aria-hidden="true" />
      </AppButton>
      {asking && (
        <AppConfirm
          open
          onClose={() => {
            setAsking(false);
          }}
          onConfirm={() => {
            toastWhen(
              remove.mutateAsync(entry.videoId),
              t("toast.removedFromHistory"),
              t("toast.failed"),
            );
          }}
          title={t("music.removeFromTitle", { title: entry.title })}
          text={t("music.removeFromText")}
          confirmLabel={t("music.remove")}
          cancelLabel={t("nav.cancel")}
        />
      )}
    </>
  );
};

/**
 * The user's history: the videos they watched, newest first, each with its channel and when it
 * was watched, playing alone from the start, and removable after asking.
 */
export const HistoryPanel = () => {
  const t = useTranslations();
  const format = useFormatter();
  const history = useHistory();

  if (history.isPending) return <ListSkeleton />;
  if (!history.data)
    return <LoadFailed message={t("music.historyFailed")} retry={history.refetch} />;
  if (history.data.length === 0) return <p>{t("music.historyEmpty")}</p>;
  return (
    <PlaylistVideos
      // Its length is the one saved with the entry
      videos={history.data.map((entry) => ({
        ...entry,
        lengthSeconds: Math.round(entry.duration),
      }))}
      detail={(entry) =>
        t("music.watchedAt", {
          author: entry.author,
          when: format.relativeTime(new Date(entry.watchedAt)),
        })
      }
      action={(entry) => <RemoveButton entry={entry} />}
    />
  );
};
