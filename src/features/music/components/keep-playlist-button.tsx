"use client";

import { useTranslations } from "next-intl";

import { AppButton } from "@/components/app-button";
import {
  type LocalCopy,
  localCopyKey,
  type LocalCopyMeta,
} from "@/features/music/api/local-copy-store";
import {
  isKept,
  keepAllLocally,
  type LocalCopies,
  useCanKeepLocally,
  useLocalCopies,
  whenKept,
} from "@/features/music/hooks/use-local-copies";
import type { PlaylistVideo } from "@/features/music/types/playlist";
import { showToast } from "@/lib/toast";

type Props = { videos: (PlaylistVideo & { author: string })[] };

// Where the list's copies are: kept counts either kind, the rest by why they stopped
const statusOf = (
  metas: LocalCopyMeta[],
  copies: LocalCopy[],
  { running, problems }: LocalCopies,
) => {
  const keys = metas.map(localCopyKey);
  const stopped = (why: string) => keys.filter((key) => problems.get(key) === why).length;
  return {
    kept: metas.filter((meta) => isKept(copies, meta.videoId)).length,
    unavailable: stopped("unavailable"),
    busy: keys.some((key) => running.has(key)),
    full: stopped("no-space") > 0,
    failed: stopped("failed") > 0,
  };
};

/** Why the last copying stopped short, below the button. */
const KeepNotes = ({ status }: { status: ReturnType<typeof statusOf> }) => {
  const t = useTranslations();
  return (
    <>
      {status.unavailable > 0 && (
        <p className="w-full text-sm text-muted-foreground">
          {t("music.keepUnavailable", { count: status.unavailable })}
        </p>
      )}
      {status.full && (
        <p role="alert" className="w-full text-sm text-destructive">
          {t("music.noSpace")}
        </p>
      )}
      {status.failed && !status.busy && (
        <p role="alert" className="w-full text-sm text-destructive">
          {t("music.keepFailed")}
        </p>
      )}
    </>
  );
};

/**
 * Keeps every video of a list (a Playlist or the Favourites) on this phone as a sound Local Copy
 * (ADR 0011, 0015, 0019): each video once, and kept once every video the server can build is there.
 */
export const KeepPlaylistButton = ({ videos }: Props) => {
  const t = useTranslations();
  const supported = useCanKeepLocally();
  const local = useLocalCopies();
  if (!supported || local.copies === null || videos.length === 0) return null;
  const metas = [
    ...new Map(
      videos.map((video) => [video.videoId, { ...video, kind: "audio" as const }]),
    ).values(),
  ];
  const status = statusOf(metas, local.copies, local);
  const total = metas.length;
  return (
    <>
      {status.kept + status.unavailable === total ? (
        <p className="text-sm text-muted-foreground">{t("music.playlistKept")}</p>
      ) : (
        <AppButton
          type="button"
          disabled={status.busy}
          onClick={() => {
            // A failure also says why below the button (KeepNotes)
            void keepAllLocally(metas)
              .then(() => whenKept(metas))
              .then((kept) => {
                showToast(t(kept ? "toast.kept" : "toast.failed"));
              });
          }}
          variant="outline"
        >
          {status.busy
            ? t("music.keepingPlaylist", { kept: status.kept, total })
            : t("music.keepPlaylist")}
        </AppButton>
      )}
      <KeepNotes status={status} />
    </>
  );
};
