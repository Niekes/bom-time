import type { PlaybackList } from "@/features/music/types/playlist";
import type { SkipSegment } from "@/features/music/types/skip";
import type { Video } from "@/features/music/types/video";

/** Playing (glossary): a video ready to play, or why it cannot, with the list it plays from. */
export type PlayingData =
  | {
      ok: true;
      video: Video;
      segments: SkipSegment[];
      list: PlaybackList | null;
      /** Built on the phone from a Local Copy (Offline): only what is kept with the copy */
      local?: true;
    }
  | {
      ok: false;
      reason: "notFound" | "unavailable" | "blocked" | "upstream";
      videoId: string;
      list: PlaybackList | null;
    };

/** What pages and the player can do with Playing. */
export type Playing = {
  /** Plays the video as Playing, from the list (a Playlist id or WL) if given */
  play: (videoId: string, list: string | null, open?: boolean) => void;
  /** Ends Playing, also one still loading (on sign-out) */
  stop: () => void;
  /** Whether the full Playing view is open */
  open: boolean;
  setOpen: (open: boolean) => void;
};
