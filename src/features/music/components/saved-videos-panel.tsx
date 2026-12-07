"use client";

import { useTranslations } from "next-intl";

import { AppButton } from "@/components/app-button";
import { ROUTES } from "@/const/routes";
import { useSavedVideos, useSetSavedVideo } from "@/features/music/api/use-saved-videos";
import { MoveToFolder } from "@/features/music/components/move-to-folder";
import { VideoCard } from "@/features/music/components/search-results";
import { VideoGridSkeleton } from "@/features/music/components/skeletons";
import { SAVED_VIDEOS_LIST } from "@/features/music/utils/paths";

/**
 * The user's Saved Videos, newest saved first, each removable and movable into a Folder; playing
 * one plays on down the list. All of them, or with `folderId` only that Folder's (then nothing
 * when it holds none).
 */
export const SavedVideosPanel = ({ folderId }: { folderId?: string }) => {
  const t = useTranslations();
  const list = useSavedVideos();
  const setSaved = useSetSavedVideo();

  if (list.isPending) return <VideoGridSkeleton />;
  if (!list.data) return <p role="alert">{t("music.savedVideosFailed")}</p>;
  // A Folder lists by name, the Songs page newest saved first
  const here = folderId
    ? list.data
        .filter((entry) => entry.folderId === folderId)
        .toSorted((a, b) => a.title.localeCompare(b.title))
    : list.data;
  if (here.length === 0) return folderId ? null : <p>{t("music.savedVideosEmpty")}</p>;
  return (
    <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {here.map((entry) => (
        <li key={entry.videoId} className="grid gap-2">
          <VideoCard
            video={{
              ...entry,
              type: "video",
              published: 0,
              thumbnail: `${ROUTES.musicStream}/vi/${entry.videoId}/mqdefault.jpg`,
            }}
            detail={entry.author}
            // A Folder is not played as one (glossary): its videos play alone
            list={folderId ? undefined : SAVED_VIDEOS_LIST}
          />
          <AppButton
            variant="ghost"
            size="sm"
            className="justify-self-start"
            disabled={setSaved.isPending}
            aria-label={t("music.removeSavedVideo", { title: entry.title })}
            onClick={() => {
              setSaved.mutate({ ...entry, saved: false });
            }}
          >
            {t("music.remove")}
          </AppButton>
          <MoveToFolder
            item={{ kind: "video", id: entry.videoId }}
            title={entry.title}
            current={entry.folderId}
          />
        </li>
      ))}
    </ul>
  );
};
