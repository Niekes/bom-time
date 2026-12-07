"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useRef, useState, useSyncExternalStore } from "react";

import { AppButton } from "@/components/app-button";
import { AppConfirm } from "@/components/app-confirm";
import { ROUTES } from "@/const/routes";
import type { DownloadKind } from "@/features/music/api/download-input";
import { useDownloads, useStartDownload } from "@/features/music/api/use-download";
import type { DownloadState } from "@/features/music/types/download";
import { formatBytes } from "@/features/music/utils/bytes";

type Nav = Navigator & { standalone?: boolean; connection?: { type?: string } };

const noSubscription = () => () => {};
// iOS home-screen apps strand the user on a download with no way back (WebKit bug 290847)
const isIosHomeScreenApp = () => (navigator as Nav).standalone === true;
// Only Chrome on Android tells; Safari never does, so there it is unknown (undefined)
const connectionType = () => (navigator as Nav).connection?.type;

/** In the iPhone home-screen app: shares the page link, to open in Safari and download there. */
const OpenInSafari = () => {
  const t = useTranslations();
  const [shared, setShared] = useState(false);
  return (
    <>
      <AppButton
        variant="outline"
        onClick={() => {
          // Rejects when the user closes the share sheet: nothing to do then
          navigator.share({ url: window.location.href }).then(
            () => {
              setShared(true);
            },
            () => {},
          );
        }}
      >
        {t("music.downloadInSafari")}
      </AppButton>
      {shared && <p className="w-full text-sm text-muted-foreground">{t("music.openInSafari")}</p>}
    </>
  );
};

type ButtonProps = {
  videoId: string;
  kind: DownloadKind;
  state: DownloadState;
  label: string;
  saveLabel: string;
  size: string;
  onStart: () => void;
  starting: boolean;
};

/** A built Download's save link, asking first unless the phone is on Wi-Fi. */
const SaveLink = ({
  videoId,
  kind,
  size,
  saveLabel,
}: Pick<ButtonProps, "videoId" | "kind" | "size" | "saveLabel">) => {
  const t = useTranslations();
  const link = useRef<HTMLAnchorElement>(null);
  // Set while the confirmed save clicks the link again (synchronously), which must not ask twice
  const confirmed = useRef(false);
  const [askText, setAskText] = useState<string | null>(null);
  return (
    <>
      <AppButton variant="outline" asChild>
        <a
          ref={link}
          href={`${ROUTES.musicDownloadApi}/${videoId}/${kind}`}
          download
          onClick={(event) => {
            const type = connectionType();
            if (confirmed.current || type === "wifi" || type === "ethernet") return;
            event.preventDefault();
            setAskText(t(type ? "music.noWifi" : "music.maybeNoWifi", { size }));
          }}
        >
          {saveLabel}
        </a>
      </AppButton>
      <AppConfirm
        open={askText !== null}
        onClose={() => {
          setAskText(null);
        }}
        onConfirm={() => {
          confirmed.current = true;
          link.current?.click();
          confirmed.current = false;
        }}
        title={t("music.mobileDataTitle")}
        text={askText ?? ""}
        confirmLabel={t("music.download")}
        cancelLabel={t("nav.cancel")}
      />
    </>
  );
};

/** One Download: start building it, wait while it builds, then save it (asking off Wi-Fi). */
const DownloadButton = ({
  videoId,
  kind,
  state,
  label,
  saveLabel,
  size,
  onStart,
  starting,
}: ButtonProps) => {
  const t = useTranslations();
  if (state === "building") {
    return (
      <AppButton variant="outline" disabled>
        {t("music.preparing")}
      </AppButton>
    );
  }
  if (state !== "ready") {
    return (
      <AppButton variant="outline" disabled={starting} onClick={onStart}>
        {label}
      </AppButton>
    );
  }
  return <SaveLink videoId={videoId} kind={kind} size={size} saveLabel={saveLabel} />;
};

/**
 * The watch page's Downloads: each is first built on the server, then saved as a file. Inside the
 * iPhone home-screen app it hands the page to Safari instead.
 */
export const DownloadButtons = ({ videoId }: { videoId: string }) => {
  const t = useTranslations();
  const format = useFormatter();
  const inHomeScreenApp = useSyncExternalStore(noSubscription, isIosHomeScreenApp, () => false);
  const downloads = useDownloads(videoId, !inHomeScreenApp);
  const start = useStartDownload(videoId);
  if (inHomeScreenApp) return <OpenInSafari />;

  const sizeOf = (bytes: number) => formatBytes(format, bytes);
  const shared = { videoId, starting: start.isPending };
  const { video, audio } = downloads.data ?? { video: null, audio: null };
  const failed = video?.state === "failed" || audio?.state === "failed" || start.isError;
  return (
    <>
      {video && (
        <DownloadButton
          {...shared}
          kind="video"
          state={video.state}
          size={sizeOf(video.size)}
          label={t("music.downloadVideo", { size: sizeOf(video.size), quality: video.quality })}
          saveLabel={t("music.saveVideo", { size: sizeOf(video.size) })}
          onStart={() => {
            start.mutate("video");
          }}
        />
      )}
      {audio && (
        <DownloadButton
          {...shared}
          kind="audio"
          state={audio.state}
          size={sizeOf(audio.size)}
          label={t("music.downloadAudio", { size: sizeOf(audio.size) })}
          saveLabel={t("music.saveAudio", { size: sizeOf(audio.size) })}
          onStart={() => {
            start.mutate("audio");
          }}
        />
      )}
      {failed && <p className="w-full text-sm text-destructive">{t("music.downloadFailed")}</p>}
    </>
  );
};
