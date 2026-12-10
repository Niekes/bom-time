"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { AppBadge } from "@/components/app-badge";
import { AppButton } from "@/components/app-button";
import { AppConfirm } from "@/components/app-confirm";
import {
  type LocalCopy,
  localCopyKey,
  type LocalCopyMeta,
} from "@/features/music/api/local-copy-store";
import { adoptList, keepList, stopKeeping, useIsKept } from "@/features/music/hooks/kept-lists";
import {
  isKept,
  type LocalCopies,
  useCanKeepLocally,
  useLocalCopies,
  whenKept,
} from "@/features/music/hooks/use-local-copies";
import type { PlaylistVideo } from "@/features/music/types/playlist";
import { showToast, toastWhen } from "@/lib/toast";

type Props = { listId: string; videos: PlaylistVideo[] };

// Where the list's copies are: kept counts either kind, the rest by why they stopped. Only a Kept
// List shows copies on their way or stopped short, not one that merely shares videos with it
// (glossary); yet a video is unavailable whichever list found that out
const statusOf = (
  metas: LocalCopyMeta[],
  copies: LocalCopy[],
  { running, problems }: LocalCopies,
  isKeptList: boolean,
) => {
  const all = metas.map(localCopyKey);
  const keys = isKeptList ? all : [];
  const stopped = (why: string, among = keys) =>
    among.filter((key) => problems.get(key) === why).length;
  const kept = metas.filter((meta) => isKept(copies, meta.videoId)).length;
  return {
    kept,
    unavailable: stopped("unavailable"),
    // All on the phone but the unavailable ones (ADR 0026)
    whole: kept + stopped("unavailable", all) === metas.length,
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

/** Stops keeping the list on this phone, after asking: its copies go unless another Kept List holds them. */
const StopKeepingButton = ({ listId }: { listId: string }) => {
  const t = useTranslations();
  const [asking, setAsking] = useState(false);
  return (
    <>
      <AppButton
        type="button"
        variant="ghost"
        className="text-muted-foreground underline"
        onClick={() => {
          setAsking(true);
        }}
      >
        {t("music.stopKeeping")}
      </AppButton>
      <AppConfirm
        open={asking}
        onClose={() => {
          setAsking(false);
        }}
        onConfirm={() => {
          toastWhen(stopKeeping(listId), t("toast.removedFromDevice"), t("toast.failed"));
        }}
        title={t("music.stopKeepingTitle")}
        text={t("music.stopKeepingText")}
        confirmLabel={t("music.delete")}
        cancelLabel={t("nav.cancel")}
      />
    </>
  );
};

type ControlsProps = {
  listId: string;
  metas: LocalCopyMeta[];
  copies: LocalCopy[];
  local: LocalCopies;
};

const KeepControls = ({ listId, metas, copies, local }: ControlsProps) => {
  const t = useTranslations();
  const kept = useIsKept(listId);
  const status = statusOf(metas, copies, local, kept === true);
  const total = metas.length;
  const { whole, busy } = status;
  // All there: a stopped list wholly on the phone (another Kept List holds its videos) is kept by a tap
  const done = whole && kept !== false;
  // A list already wholly on the phone (kept before Kept Lists) becomes one (ADR 0026)
  useEffect(() => {
    if (whole && kept === false) void adoptList(listId, metas);
  }, [whole, kept, listId, metas]);
  return (
    <>
      {done && <AppBadge>{t("music.playlistKept")}</AppBadge>}
      {!done && busy && (
        <AppBadge muted>
          <span aria-hidden="true">{t("music.keepingCount", { kept: status.kept, total })}</span>
          <span className="sr-only">
            {t("music.keepingPlaylist", { kept: status.kept, total })}
          </span>
        </AppBadge>
      )}
      {!done && !busy && (
        <AppButton
          type="button"
          onClick={() => {
            // A failure also says why below the button (KeepNotes)
            void keepList(listId, metas)
              .then(() => whenKept(metas))
              .then((copied) => {
                showToast(t(copied ? "toast.kept" : "toast.failed"));
              });
          }}
          variant="outline"
        >
          {t("music.keepPlaylist")}
        </AppButton>
      )}
      {kept === true && <StopKeepingButton listId={listId} />}
      <KeepNotes status={status} />
    </>
  );
};

/**
 * Keeps a list (a Playlist or the Favourites) on this phone as a Kept List of sound Local Copies
 * (ADR 0011, 0015, 0019, 0026, 0027): each video once, and kept once every video with a sound stream
 * is there. A Kept List can be stopped here.
 */
export const KeepPlaylistButton = ({ listId, videos }: Props) => {
  const supported = useCanKeepLocally();
  const local = useLocalCopies();
  const metas = useMemo(
    () => [
      ...new Map(
        videos.map((video) => [video.videoId, { ...video, kind: "audio" as const }]),
      ).values(),
    ],
    [videos],
  );
  if (!supported || local.copies === null || videos.length === 0) return null;
  return <KeepControls listId={listId} metas={metas} copies={local.copies} local={local} />;
};
