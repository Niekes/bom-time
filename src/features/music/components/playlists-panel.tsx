"use client";

import { EighthNote } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import {
  AppTrackList,
  AppTrackListItem,
  AppTrackListItemContent,
  AppTrackListItemDescription,
  AppTrackListItemTitle,
} from "@/components/app-track-list";
import { ROUTES } from "@/const/routes";
import { useSavedPlaylists } from "@/features/music/api/use-saved-playlists";
import { LoadFailed } from "@/features/music/components/load-failed";
import { ListSkeleton } from "@/features/music/components/skeletons";

/**
 * The user's Saved Playlists as audiocn's TrackList (ADR 0010), newest saved first: each a link
 * to its page with its channel and video count, or that it no longer loads. Un-saving happens on
 * the Playlist itself.
 */
export const PlaylistsPanel = () => {
  const t = useTranslations();
  const list = useSavedPlaylists();

  if (list.isPending) return <ListSkeleton />;
  if (!list.data) return <LoadFailed message={t("music.playlistsFailed")} retry={list.refetch} />;
  if (list.data.length === 0) return <p>{t("music.playlistsEmpty")}</p>;
  return (
    <AppTrackList size="lg" className="mb-6 gap-2">
      {list.data.map(({ playlistId, title, author, videoCount }) => (
        // The link inside takes focus and the tap, not the row
        <AppTrackListItem key={playlistId} tabIndex={-1} className="p-0 text-base">
          <Link
            href={`${ROUTES.musicPlaylist}/${playlistId}`}
            className="flex min-w-0 flex-1 items-start gap-3 self-stretch rounded-lg p-1"
          >
            {/* As tall as the title and channel together, so the row is even above and below */}
            <span className="grid size-12 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
              <EighthNote className="size-5" />
            </span>
            <AppTrackListItemContent>
              <AppTrackListItemTitle>{title}</AppTrackListItemTitle>
              <AppTrackListItemDescription className="mt-1 text-sm">
                {videoCount === null ? t("music.playlistGone") : author}
              </AppTrackListItemDescription>
            </AppTrackListItemContent>
            {videoCount !== null && (
              <span className="shrink-0 text-sm text-muted-foreground">
                {t("music.playlistVideos", { count: videoCount })}
              </span>
            )}
          </Link>
        </AppTrackListItem>
      ))}
    </AppTrackList>
  );
};
