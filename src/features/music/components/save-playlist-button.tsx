"use client";

import { cn } from "cn";
import { Save } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { AppButton } from "@/components/app-button";
import { AppConfirm } from "@/components/app-confirm";
import { useSavedPlaylists, useSetSavedPlaylist } from "@/features/music/api/use-saved-playlists";
import type { SavedPlaylist } from "@/features/music/types/saved-playlist";
import { toastWhen } from "@/lib/toast";

// Saved: a solid disk, its label and shutter drawn as lines in the page's colour. Leans on Lucide
// drawing the disk as body, label, shutter, in that order (the test checks the label)
const CUT_OUTS = "[&>path:nth-child(n+2)]:stroke-background [&>path:nth-child(3)]:fill-none";

/** The floppy disk: saves the Playlist, or removes it after asking when the user already saved it. */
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
        size="icon"
        aria-pressed={saved}
        aria-label={t("music.savePlaylist")}
        disabled={!list.data || setSaved.isPending}
        onClick={() => {
          if (saved) setAsking(true);
          else setAndTell(true);
        }}
      >
        <Save fill={saved ? "currentColor" : "none"} className={cn("size-5", saved && CUT_OUTS)} />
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

/**
 * For a Playlist that no longer loads: the same button under the title it was saved with, while
 * the user has it saved, so it can still be un-saved (glossary: Saved Playlist).
 */
export const UnsaveGonePlaylistButton = ({ playlistId }: { playlistId: string }) => {
  const entry = useSavedPlaylists().data?.find((saved) => saved.playlistId === playlistId);
  return entry ? <SavePlaylistButton playlist={entry} /> : null;
};
