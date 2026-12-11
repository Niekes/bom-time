"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

import { AppButton } from "@/components/app-button";
import { AppConfirm } from "@/components/app-confirm";
import { type LocalCopy, localVideos } from "@/features/music/api/local-copy-store";
import { PlaylistVideos } from "@/features/music/components/playlist-videos";
import { ListSkeleton } from "@/features/music/components/skeletons";
import { deleteEverything, holds, useKeptLists } from "@/features/music/hooks/kept-lists";
import { removeCopiesOf, useLocalCopies } from "@/features/music/hooks/use-local-copies";
import type { PlaylistVideo } from "@/features/music/types/playlist";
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
 * Deletes everything Bom Time keeps on the phone, after asking. Every Kept List stops, and every
 * copy goes, also files a failed delete left behind that no list shows.
 */
const DeleteEverythingButton = () => {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const [asking, setAsking] = useState(false);
  return (
    <>
      <AppButton
        type="button"
        variant="outline"
        onClick={() => {
          setAsking(true);
        }}
        className="mb-4 w-full"
      >
        {t("music.deleteEverything")}
      </AppButton>
      {asking && (
        <AppConfirm
          open
          onClose={() => {
            setAsking(false);
          }}
          onConfirm={() => {
            toastWhen(
              // Reads the space again even when the list was empty before: hidden files freed it.
              // The toast does not wait for that
              deleteEverything().finally(() => {
                void queryClient.invalidateQueries({ queryKey: queryKeys.music.storage._def });
              }),
              t("toast.deletedEverything"),
              t("toast.failed"),
            );
          }}
          title={t("music.deleteEverythingTitle")}
          text={t("music.deleteEverythingText")}
          confirmLabel={t("music.delete")}
          cancelLabel={t("nav.cancel")}
        />
      )}
    </>
  );
};

/** A video on the phone, with its Local Copies: one per kind. */
type OnDevice = PlaylistVideo & { copies: LocalCopy[] };

/** Each copy's kind and size, or how far it is, on one line. */
const CopyLine = ({ copies }: { copies: LocalCopy[] }) => {
  const t = useTranslations();
  const format = useFormatter();
  return (
    // Its own line, wrapping, though the description it sits in is cut to one
    <span className="block whitespace-normal">
      {copies
        .map((copy) =>
          copy.stored === copy.size
            ? t("music.keptKind", { kind: copy.kind, size: formatBytes(format, copy.stored) })
            : t("music.keptPartly", {
                kind: copy.kind,
                share: copy.size ? copy.stored / copy.size : 0,
              }),
        )
        .join(" · ")}
    </span>
  );
};

/** Deletes every copy of the video from the phone, after asking. */
const DeleteButton = ({ video }: { video: OnDevice }) => {
  const t = useTranslations();
  const [asking, setAsking] = useState(false);
  return (
    <>
      <AppButton
        type="button"
        variant="ghost"
        size="icon"
        aria-label={t("music.removeFromDevice", { title: video.title })}
        onClick={() => {
          setAsking(true);
        }}
        className="text-muted-foreground"
      >
        <Trash2 aria-hidden="true" />
      </AppButton>
      {asking && (
        <AppConfirm
          open
          onClose={() => {
            setAsking(false);
          }}
          onConfirm={() => {
            toastWhen(
              removeCopiesOf(video.videoId),
              t("toast.removedFromDevice"),
              t("toast.failed"),
            );
          }}
          title={t("music.removeFromDeviceTitle", { title: video.title })}
          text={t("music.removeFromDeviceText")}
          confirmLabel={t("music.delete")}
          cancelLabel={t("nav.cancel")}
        />
      )}
    </>
  );
};

/**
 * Videos on the phone as rows: channel and copies under the title, and a delete button unless a
 * Kept List holds the video (only stopping that list deletes it, ADR 0026).
 */
const CopyRows = ({ videos, listId }: { videos: OnDevice[]; listId?: string | undefined }) => {
  const keptLists = useKeptLists();
  return (
    <PlaylistVideos
      videos={videos}
      {...(listId ? { listId } : {})}
      detail={(video) => (
        <>
          {video.author}
          <CopyLine copies={video.copies} />
        </>
      )}
      action={(video) => !holds(keptLists, video.videoId) && <DeleteButton video={video} />}
    />
  );
};

/** One row per video, from its copies; the first copy names it. */
const byVideo = (copies: LocalCopy[], videoIds: Set<string>) =>
  [...videoIds].map((videoId): OnDevice => {
    const kinds = copies.filter((copy) => copy.videoId === videoId);
    const { title, author, lengthSeconds } = kinds[0] as LocalCopy;
    return { videoId, title, author, lengthSeconds, copies: kinds };
  });

/**
 * The Local Copies on this phone. The finished ones come first, in Autoplay's order, each playing
 * from `list` if given (Offline: LOCAL_LIST, Autoplay through them all); those still coming play
 * alone. With `deleteAll`, a button deletes everything, shown even when the list is empty. Offline
 * leaves it out: there, the copies are all there is to play.
 */
export const OnDevicePanel = ({ list, deleteAll }: { list?: string; deleteAll?: boolean }) => {
  const t = useTranslations();
  const { copies } = useLocalCopies();

  if (!copies) return <ListSkeleton />;
  const ready = new Set(localVideos(copies).map((copy) => copy.videoId));
  const coming = new Set(copies.map((copy) => copy.videoId).filter((id) => !ready.has(id)));
  return (
    <>
      <StorageLine count={copies.length} />
      {deleteAll && <DeleteEverythingButton />}
      {copies.length === 0 ? (
        <p>{t("music.onDeviceEmpty")}</p>
      ) : (
        <div className="grid gap-2">
          {ready.size > 0 && <CopyRows videos={byVideo(copies, ready)} listId={list} />}
          {coming.size > 0 && <CopyRows videos={byVideo(copies, coming)} />}
        </div>
      )}
    </>
  );
};
