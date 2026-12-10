import { fetchDownloads, fetchStreamPart } from "@/features/music/api/saved-progress";

// This long without a byte, and the video fails (ADR 0028)
const STALL_MS = 30_000;
// The wait before trying a piece that brought nothing again
const RETRY_MS = 2_000;

// The bytes of one piece as far as they came, and when the last of them came (null: none): a
// connection that drops keeps what arrived, and an answer that is no piece of the stream (YouTube's
// or the server's error) brings nothing
const readPiece = async (url: string, from: number, signal: AbortSignal) => {
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let lastByteAt: number | null = null;
  try {
    const response = await fetchStreamPart(
      url,
      from,
      AbortSignal.any([signal, AbortSignal.timeout(STALL_MS)]),
    );
    const reader = response.status === 206 ? response.body?.getReader() : undefined;
    for (let read = await reader?.read(); read && !read.done; read = await reader?.read()) {
      chunks.push(read.value);
      lastByteAt = Date.now();
    }
  } catch (error) {
    if (signal.aborted) throw error;
  }
  return { piece: new Blob(chunks), lastByteAt };
};

const pause = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

// shortcut: a long video waits for all of it and sits in memory whole (a one-hour mix ≈ 58 MB); play
// it natively from the stream address if a mix waits much more than 10 s on prod (ADR 0028)
/**
 * The video's whole sound, in memory only (ADR 0028): the AAC stream a Local Copy keeps, pulled
 * through the stream route. Goes on where a piece stopped; fails after 30 s without a byte. null
 * for a video without one.
 */
export const fetchWholeSound = async (videoId: string, signal: AbortSignal) => {
  const { audio } = await fetchDownloads(
    videoId,
    AbortSignal.any([signal, AbortSignal.timeout(STALL_MS)]),
  );
  if (!audio) return null;
  const parts: Blob[] = [];
  let stored = 0;
  let lastByte = Date.now();
  while (stored < audio.size) {
    const { piece, lastByteAt } = await readPiece(audio.url, stored, signal);
    parts.push(piece);
    stored += piece.size;
    if (lastByteAt !== null) lastByte = lastByteAt;
    else if (Date.now() - lastByte >= STALL_MS) throw new Error("The sound stalled");
    else await pause(RETRY_MS);
  }
  return new Blob(parts, { type: "audio/mp4" });
};
