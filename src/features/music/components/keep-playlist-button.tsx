"use client";

import { useTranslations } from "next-intl";

import { localCopyKey } from "@/features/music/api/local-copy-store";
import { useCanKeepLocally } from "@/features/music/components/local-copy-buttons";
import { keepAllLocally, useLocalCopies } from "@/features/music/hooks/use-local-copies";
import type { Playlist } from "@/features/music/types/playlist";

/** Keeps every video of the Playlist on this phone as a sound Local Copy (ADR 0011, 0015). */
export const KeepPlaylistButton = ({ playlist }: { playlist: Playlist }) => {
  const t = useTranslations();
  const supported = useCanKeepLocally();
  const { copies, running, problems } = useLocalCopies();
  if (!supported || copies === null || playlist.videos.length === 0) return null;
  // shortcut: a Playlist names no channel per video, so each copy takes the Playlist's owner (an Album's artist); add the video's author to PlaylistVideo if that misleads
  const metas = playlist.videos.map((video) => ({
    ...video,
    kind: "audio" as const,
    author: playlist.author,
  }));
  const keys = metas.map(localCopyKey);
  const kept = copies.filter((c) => c.stored === c.size && keys.includes(localCopyKey(c))).length;
  if (kept === metas.length) {
    return <p className="text-sm text-muted-foreground">{t("music.playlistKept")}</p>;
  }
  const busy = keys.some((key) => running.has(key));
  const full = keys.some((key) => problems.get(key) === "no-space");
  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          void keepAllLocally(metas);
        }}
        className="rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"
      >
        {busy ? t("music.keepingPlaylist", { kept, total: metas.length }) : t("music.keepPlaylist")}
      </button>
      {full && (
        <p role="alert" className="w-full text-sm text-destructive">
          {t("music.noSpace")}
        </p>
      )}
    </>
  );
};
