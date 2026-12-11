"use client";

import { cn } from "cn";
import { MonitorDown, MonitorX } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useMemo, useState } from "react";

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

type Props = { listId: string; videos: PlaylistVideo[]; children?: ReactNode };

// Where the list's copies are: kept counts either kind, the rest by why they stopped. Only a Kept
// List shows copies on their way or stopped short, not one that merely shares Songs with it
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

/** Why the last copying stopped short, under the status line. */
const KeepNotes = ({ status }: { status: ReturnType<typeof statusOf> }) => {
  const t = useTranslations();
  return (
    <>
      {status.unavailable > 0 && (
        <p className="text-sm text-muted-foreground">
          {t("music.keepUnavailable", { count: status.unavailable })}
        </p>
      )}
      {status.full && (
        <p role="alert" className="text-sm text-destructive">
          {t("music.noSpace")}
        </p>
      )}
      {status.failed && !status.busy && (
        <p role="alert" className="text-sm text-destructive">
          {t("music.keepFailed")}
        </p>
      )}
    </>
  );
};

// What the device button does: keep the list, or stop keeping a Kept List
const KEEP = {
  Icon: MonitorDown,
  destructive: false,
  label: "music.keepPlaylist",
  title: "music.keepTitle",
  text: "music.keepText",
  confirm: "music.keepConfirm",
} as const;
const STOP = {
  Icon: MonitorX,
  // Only stopping deletes
  destructive: true,
  label: "music.stopKeeping",
  title: "music.stopKeepingTitle",
  text: "music.stopKeepingText",
  confirm: "music.delete",
} as const;

/**
 * The device button: keeps the list on this phone, or stops keeping a Kept List (its copies go
 * unless another Kept List holds them). Both ask first.
 */
const DeviceToggle = ({
  kept,
  keep,
  stop,
}: {
  kept: boolean;
  keep: () => void;
  stop: () => void;
}) => {
  const t = useTranslations();
  const [asking, setAsking] = useState(false);
  const { Icon, destructive, ...words } = kept ? STOP : KEEP;
  return (
    <>
      <AppButton
        variant="outline"
        size="icon"
        aria-label={t(words.label)}
        onClick={() => {
          setAsking(true);
        }}
      >
        <Icon className="size-5" />
      </AppButton>
      <AppConfirm
        open={asking}
        onClose={() => {
          setAsking(false);
        }}
        onConfirm={kept ? stop : keep}
        title={t(words.title)}
        text={t(words.text)}
        confirmLabel={t(words.confirm)}
        cancelLabel={t("nav.cancel")}
        destructive={destructive}
      />
    </>
  );
};

/** The list's buttons in one row, the first taking the room the others leave. */
const Row = ({ children }: { children: ReactNode }) => (
  <div className="flex items-center gap-2">{children}</div>
);

type StatusProps = {
  status: ReturnType<typeof statusOf>;
  total: number;
  kept: boolean | null;
  /** All there: also a stopped list wholly on the phone (another Kept List holds its videos) */
  done: boolean;
  retry: () => void;
};

/**
 * Where the list's copies stand, centred above the row: how far a Kept List got (pulsing while
 * copying; busy only counts a Kept List) or got before it stopped short, why it stopped, and a
 * second try. Nothing once all are there: the device button's icon says the list is kept.
 */
const KeepStatus = ({ status, total, kept, done, retry }: StatusProps) => {
  const t = useTranslations();
  const count = { kept: status.kept, total };
  const line =
    !done && kept === true && t(status.busy ? "music.keepingPlaylist" : "music.keptCount", count);
  return (
    // contents: no empty row in the grid when nothing shows
    <div className="contents text-center">
      {line && (
        <p
          className={cn(
            "text-sm text-muted-foreground",
            status.busy && "motion-safe:animate-pulse",
          )}
        >
          {line}
        </p>
      )}
      <KeepNotes status={status} />
      {/* Also after a reload forgot why it stopped */}
      {kept === true && !done && !status.busy && (
        <AppButton
          variant="ghost"
          className="justify-self-center px-0 text-muted-foreground underline"
          onClick={retry}
        >
          {t("music.keepAgain")}
        </AppButton>
      )}
    </div>
  );
};

type ControlsProps = {
  listId: string;
  metas: LocalCopyMeta[];
  copies: LocalCopy[];
  local: LocalCopies;
  children: ReactNode;
};

const KeepControls = ({ listId, metas, copies, local, children }: ControlsProps) => {
  const t = useTranslations();
  const kept = useIsKept(listId);
  const status = statusOf(metas, copies, local, kept === true);
  const { whole } = status;
  // All there, unless this phone stopped keeping the list: then a tap keeps it again
  const done = whole && kept !== false;
  // A list already wholly on the phone (kept before Kept Lists) becomes one (ADR 0026)
  useEffect(() => {
    if (whole && kept === false) void adoptList(listId, metas);
  }, [whole, kept, listId, metas]);
  const keep = () => {
    // A failure also says why (KeepNotes)
    void keepList(listId, metas)
      .then(() => whenKept(metas))
      .then((copied) => {
        showToast(t(copied ? "toast.kept" : "toast.failed"));
      });
  };
  return (
    <>
      <KeepStatus status={status} total={metas.length} kept={kept} done={done} retry={keep} />
      <Row>
        {children}
        {/* Not while it looks kept but the phone cannot yet tell whether it keeps it */}
        {!(done && kept === null) && (
          <DeviceToggle
            kept={kept === true}
            keep={keep}
            stop={() => {
              toastWhen(stopKeeping(listId), t("toast.removedFromDevice"), t("toast.failed"));
            }}
          />
        )}
      </Row>
    </>
  );
};

/**
 * A list's buttons (a Playlist's or the Favourites': the caller's, then the device button) under
 * where its Local Copies stand. The device button keeps the list on this phone as a Kept List of
 * sound Local Copies (ADR 0011, 0015, 0019, 0026, 0027): each video once, and kept once every
 * video with a sound stream is there; or it stops keeping a Kept List.
 */
export const ListActions = ({ listId, videos, children }: Props) => {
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
  return (
    <div className="grid gap-2">
      {!supported || local.copies === null || videos.length === 0 ? (
        <Row>{children}</Row>
      ) : (
        <KeepControls listId={listId} metas={metas} copies={local.copies} local={local}>
          {children}
        </KeepControls>
      )}
    </div>
  );
};
