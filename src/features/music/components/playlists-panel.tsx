"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { AppButton } from "@/components/app-button";
import { AppConfirm } from "@/components/app-confirm";
import { ROUTES } from "@/const/routes";
import { useSavedPlaylists, useSetSavedPlaylist } from "@/features/music/api/use-saved-playlists";
import { LoadFailed } from "@/features/music/components/load-failed";
import { ListSkeleton } from "@/features/music/components/skeletons";
import type { SavedPlaylist, SavedPlaylistEntry } from "@/features/music/types/saved-playlist";
import { toastWhen } from "@/lib/toast";

// Its title and owner, or that it no longer loads
const PlaylistLink = ({ entry }: { entry: SavedPlaylistEntry }) => {
  const t = useTranslations();
  return (
    <Link href={`${ROUTES.musicPlaylist}/${entry.playlistId}`} className="group grid">
      <span className="font-medium group-hover:underline">{entry.title}</span>
      <span className="text-sm text-muted-foreground">
        {entry.available ? entry.author : t("music.playlistGone")}
      </span>
    </Link>
  );
};

/** The user's Saved Playlists, newest saved first, each removable after asking; one that no longer loads says so. */
export const PlaylistsPanel = () => {
  const t = useTranslations();
  const list = useSavedPlaylists();
  const setSaved = useSetSavedPlaylist();
  const [asking, setAsking] = useState<SavedPlaylist | null>(null);

  if (list.isPending) return <ListSkeleton />;
  if (!list.data) return <LoadFailed message={t("music.playlistsFailed")} retry={list.refetch} />;
  if (list.data.length === 0) return <p>{t("music.playlistsEmpty")}</p>;
  return (
    <>
      <ul className="mb-6 grid gap-3">
        {list.data.map((entry) => (
          <li key={entry.playlistId} className="flex flex-wrap items-center justify-between gap-3">
            <PlaylistLink entry={entry} />
            <AppButton
              variant="ghost"
              disabled={setSaved.isPending}
              aria-label={t("music.removePlaylist", { title: entry.title })}
              onClick={() => {
                setAsking(entry);
              }}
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
              setSaved.mutateAsync({ ...asking, saved: false }),
              t("toast.playlistRemoved"),
              t("toast.failed"),
            );
          }}
          title={t("music.removePlaylistTitle", { title: asking.title })}
          text={t("music.removePlaylistText")}
          confirmLabel={t("music.remove")}
          cancelLabel={t("nav.cancel")}
        />
      )}
    </>
  );
};
