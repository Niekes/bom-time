"use client";

import { useTranslations } from "next-intl";

import { AppButton } from "@/components/app-button";
import { useSavedPlaylists, useSetSavedPlaylist } from "@/features/music/api/use-saved-playlists";
import type { SavedPlaylist } from "@/features/music/types/saved-playlist";

/** Saves the Playlist, or removes it when the user already saved it. */
export const SavePlaylistButton = ({ playlist }: { playlist: SavedPlaylist }) => {
  const t = useTranslations();
  const list = useSavedPlaylists();
  const setSaved = useSetSavedPlaylist();
  const saved = list.data?.some((entry) => entry.playlistId === playlist.playlistId) ?? false;
  return (
    <AppButton
      variant="outline"
      size="sm"
      aria-pressed={saved}
      disabled={!list.data || setSaved.isPending}
      onClick={() => {
        setSaved.mutate({ ...playlist, saved: !saved });
      }}
    >
      {t(saved ? "music.playlistSaved" : "music.savePlaylist")}
    </AppButton>
  );
};
