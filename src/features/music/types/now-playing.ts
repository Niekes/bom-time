import type { PlaybackList } from "@/features/music/types/playlist";
import type { SkipSegment } from "@/features/music/types/skip";
import type { Video } from "@/features/music/types/video";

/** Now Playing (glossary): a video ready to play, or why it cannot, with the list it plays from. */
export type NowPlayingData =
  | { ok: true; video: Video; segments: SkipSegment[]; list: PlaybackList | null }
  | {
      ok: false;
      reason: "notFound" | "unavailable" | "upstream";
      videoId: string;
      list: PlaybackList | null;
    };

/** What Music's pages and the player can do with Now Playing. */
export type NowPlaying = {
  /** Plays the video as Now Playing, from the list (a Playlist id or WL) if given */
  play: (videoId: string, list: string | null, open?: boolean) => void;
  /** Whether the full Now Playing view is open */
  open: boolean;
  setOpen: (open: boolean) => void;
};
