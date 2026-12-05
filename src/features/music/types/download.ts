/** How far a Download is on the server: not started, being built, ready to save, or failed. */
export type DownloadState = "none" | "building" | "ready" | "failed";

/** The Downloads a video offers, each null when it cannot be built under 5 GB. */
export type DownloadInfo = {
  video: { size: number; quality: string; state: DownloadState } | null;
  audio: { size: number; state: DownloadState } | null;
};
