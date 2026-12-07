"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { AppButton } from "@/components/app-button";
import { AppConfirm } from "@/components/app-confirm";
import { useSavedPlaylists, useSetSavedPlaylist } from "@/features/music/api/use-saved-playlists";
import type { SavedPlaylist } from "@/features/music/types/saved-playlist";
import { toastWhen } from "@/lib/toast";

/** Saves the Playlist, or removes it after asking when the user already saved it. */
export const SavePlaylistButton = ({ playlist }: { playlist: SavedPlaylist }) => {
  const t = useTranslations();
  const list = useSavedPlaylists();
  const setSaved = useSetSavedPlaylist();
  const [asking, setAsking] = useState(false);
  const saved = list.data?.some((entry) => entry.playlistId === playlist.playlistId) ?? false;
  const setAndTell = (next: boolean) => {
    toastWhen(
      setSaved.mutateAsync({ ...playlist, saved: next }),
      t(next ? "toast.playlistSaved" : "toast.playlistRemoved"),
      t("toast.failed"),
    );
  };
  return (
    <>
      <AppButton
        variant="outline"
        aria-pressed={saved}
        disabled={!list.data || setSaved.isPending}
        onClick={() => {
          if (saved) setAsking(true);
          else setAndTell(true);
        }}
      >
        {t(saved ? "music.playlistSaved" : "music.savePlaylist")}
      </AppButton>
      <AppConfirm
        open={asking}
        onClose={() => {
          setAsking(false);
        }}
        onConfirm={() => {
          setAndTell(false);
        }}
        title={t("music.removePlaylistTitle", { title: playlist.title })}
        text={t("music.removePlaylistText")}
        confirmLabel={t("music.remove")}
        cancelLabel={t("nav.cancel")}
      />
    </>
  );
};
