"use client";

import { useQuery } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

import { AppButton } from "@/components/app-button";
import { AppConfirm } from "@/components/app-confirm";
import { ROUTES } from "@/const/routes";
import { type LocalCopy, localVideos } from "@/features/music/api/local-copy-store";
import { VideoCard } from "@/features/music/components/search-results";
import { VideoGridSkeleton } from "@/features/music/components/skeletons";
import { holds, useKeptLists } from "@/features/music/hooks/kept-lists";
import { removeLocalCopy, useLocalCopies } from "@/features/music/hooks/use-local-copies";
import { formatBytes } from "@/features/music/utils/bytes";
import { queryKeys } from "@/lib/query-keys";
import { toastWhen } from "@/lib/toast";

/** The space Bom Time uses on the phone and what is left, read again as copies come and go. */
const StorageLine = ({ count }: { count: number }) => {
  const t = useTranslations();
  const format = useFormatter();
  const estimate = useQuery({
    queryKey: queryKeys.music.storage(count).queryKey,
    queryFn: () => navigator.storage.estimate(),
  });
  if (!estimate.data) return null;
  const { usage = 0, quota = 0 } = estimate.data;
  return (
    <p className="mb-4 text-sm text-muted-foreground">
      {t("music.storage", {
        used: formatBytes(format, usage),
        free: formatBytes(format, quota - usage),
      })}
    </p>
  );
};

/**
 * One Local Copy of a video: its kind and size (or how far it is), and a delete button unless a
 * Kept List holds it (only stopping that list deletes it, ADR 0026).
 */
const CopyLine = ({ copy }: { copy: LocalCopy }) => {
  const t = useTranslations();
  const format = useFormatter();
  const [asking, setAsking] = useState(false);
  const held = holds(useKeptLists(), copy.videoId);
  return (
    // A <div>: the dialog inside may not sit in a <p>
    <div className="flex items-center gap-3 text-sm">
      <span>
        {copy.stored === copy.size
          ? t("music.keptKind", { kind: copy.kind, size: formatBytes(format, copy.stored) })
          : t("music.keptPartly", {
              kind: copy.kind,
              share: copy.size ? copy.stored / copy.size : 0,
            })}
      </span>
      {!held && (
        <AppButton
          type="button"
          aria-label={t("music.removeFromDevice", { title: copy.title, kind: copy.kind })}
          onClick={() => {
            setAsking(true);
          }}
          variant="ghost"
          className="text-muted-foreground underline"
        >
          {t("music.remove")}
        </AppButton>
      )}
      <AppConfirm
        open={asking}
        onClose={() => {
          setAsking(false);
        }}
        onConfirm={() => {
          toastWhen(removeLocalCopy(copy), t("toast.removedFromDevice"), t("toast.failed"));
        }}
        title={t("music.removeFromDeviceTitle", { title: copy.title })}
        text={t("music.removeFromDeviceText", { kind: copy.kind })}
        confirmLabel={t("music.delete")}
        cancelLabel={t("nav.cancel")}
      />
    </div>
  );
};

/**
 * The Local Copies on this phone, one card per video, each copy with its size (or how far it
 * is) and a delete button. A finished one plays from `list` if given (Offline: LOCAL_LIST,
 * Autoplay through them all), else alone.
 */
export const OnDevicePanel = ({ list }: { list?: string }) => {
  const t = useTranslations();
  const { copies } = useLocalCopies();

  if (!copies) return <VideoGridSkeleton />;
  // The finished ones in the order Autoplay goes through them, then those still coming
  const playable = new Set(localVideos(copies).map((copy) => copy.videoId));
  const videos = [...new Set([...playable, ...copies.map((copy) => copy.videoId)])];
  return (
    <>
      <StorageLine count={copies.length} />
      {copies.length === 0 ? (
        <p>{t("music.onDeviceEmpty")}</p>
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {videos.map((videoId) => {
            const kinds = copies.filter((copy) => copy.videoId === videoId);
            const [first] = kinds as [LocalCopy, ...LocalCopy[]];
            return (
              <li key={videoId} className="grid content-start gap-2">
                <VideoCard
                  video={{
                    ...first,
                    type: "video",
                    published: 0,
                    thumbnail: `${ROUTES.musicStream}/vi/${videoId}/mqdefault.jpg`,
                  }}
                  detail={first.author}
                  list={playable.has(videoId) ? list : undefined}
                />
                {kinds.map((copy) => (
                  <CopyLine key={copy.kind} copy={copy} />
                ))}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
};
