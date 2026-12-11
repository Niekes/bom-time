import type { FrameSource } from "@/lib/audio/types";

// Patched for Bom Time: only audiocn's controller types. The player is always driven from outside
// (useMediaController over the Playing <video>), so audiocn's own <audio> hook is gone.

export type AudioPlayerStatus =
  | "idle"
  | "loading"
  | "ready"
  | "playing"
  | "paused"
  | "ended"
  | "error";

export interface AudioPlayerController {
  /** The media element. Pass it to `useAudioAnalyser` or `useWebAudioMixer`. */
  element: HTMLAudioElement | null;
  status: AudioPlayerStatus;
  playing: boolean;
  /** Updates about four times a second. Use `time` for a smooth playhead. */
  currentTime: number;
  duration: number;
  /** End of the buffered range, in seconds. */
  buffered: number;
  volume: number;
  muted: boolean;
  playbackRate: number;
  loop: boolean;
  error: MediaError | null;
  play: () => Promise<void>;
  pause: () => void;
  toggle: () => Promise<void>;
  seek: (seconds: number) => void;
  setVolume: (volume: number) => void;
  setMuted: (muted: boolean) => void;
  setPlaybackRate: (rate: number) => void;
  setLoop: (loop: boolean) => void;
  /** The current time on every animation frame while playing with the seek bar on screen, and once each time it shows. */
  time: FrameSource<number>;
}
