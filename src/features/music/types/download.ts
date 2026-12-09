/**
 * Where a video's sound Local Copy comes from (ADR 0027): the size of its AAC stream and its
 * address on the app's stream route; null when the video has none.
 */
export type DownloadInfo = { audio: { size: number; url: string } | null };
