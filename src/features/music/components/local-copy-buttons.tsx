"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";

import type { DownloadKind } from "@/features/music/api/download-input";
import { localCopyKey } from "@/features/music/api/local-copy-store";
import { useDownloads } from "@/features/music/api/use-download";
import {
  keepLocally,
  removeLocalCopy,
  useLocalCopies,
} from "@/features/music/hooks/use-local-copies";
import type { Video } from "@/features/music/types/video";
import { formatBytes } from "@/features/music/utils/bytes";

const noSubscription = () => () => {};
// Writing a file piece by piece came with Safari 26 (ADR 0011)
const canKeep = () =>
  typeof FileSystemFileHandle !== "undefined" && "createWritable" in FileSystemFileHandle.prototype;

const BUTTON =
  "rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2";

const LABELS = {
  video: { keep: "music.keepVideo", kept: "music.keptVideo" },
  audio: { keep: "music.keepAudio", kept: "music.keptAudio" },
} as const;

type Props = { video: Video; kind: DownloadKind; size: number };

/** One Local Copy of the video: start it, follow and cancel it, or see that it is there. */
const LocalCopyButton = ({ video, kind, size }: Props) => {
  const t = useTranslations();
  const format = useFormatter();
  const { copies, running, problems } = useLocalCopies();
  const key = localCopyKey({ videoId: video.videoId, kind });
  const copy = copies?.find((c) => localCopyKey(c) === key);
  const problem = problems.get(key);
  const meta = { ...video, kind };
  if (running.has(key)) {
    return (
      <p className="flex items-center gap-2 text-sm">
        <output>{t("music.keeping", { share: copy?.size ? copy.stored / copy.size : 0 })}</output>
        <button
          type="button"
          className={BUTTON}
          onClick={() => {
            void removeLocalCopy(meta);
          }}
        >
          {t("music.cancel")}
        </button>
      </p>
    );
  }
  if (copy && copy.stored === copy.size) {
    return <p className="text-sm text-muted-foreground">{t(LABELS[kind].kept)}</p>;
  }
  return (
    <>
      <button
        type="button"
        className={BUTTON}
        onClick={() => {
          keepLocally(meta);
        }}
      >
        {t(LABELS[kind].keep, { size: formatBytes(format, size) })}
      </button>
      {problem && (
        <p role="alert" className="w-full text-sm text-destructive">
          {t(problem === "no-space" ? "music.noSpace" : "music.keepFailed")}
        </p>
      )}
    </>
  );
};

/** The playing video's Local Copies, where the browser can keep files (ADR 0011). */
export const LocalCopyButtons = ({ video }: { video: Video }) => {
  const supported = useSyncExternalStore(noSubscription, canKeep, () => false);
  const downloads = useDownloads(video.videoId, supported);
  if (!supported || !downloads.data) return null;
  const { video: picture, audio } = downloads.data;
  return (
    <>
      {picture && <LocalCopyButton video={video} kind="video" size={picture.size} />}
      {audio && <LocalCopyButton video={video} kind="audio" size={audio.size} />}
    </>
  );
};
