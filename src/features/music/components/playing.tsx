"use client";

import { useEventListener } from "ahooks";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";

import { fetchPlaying } from "@/features/music/api/saved-progress";
import { PlayingSession } from "@/features/music/components/playing-session";
import type { Playing, PlayingData } from "@/features/music/types/playing";
import { watchTarget } from "@/features/music/utils/paths";

const PlayingContext = createContext<Playing | null>(null);

/** Playing (glossary), for any component on a page. */
export const usePlaying = () => {
  const context = useContext(PlayingContext);
  if (!context) throw new Error("usePlaying needs the PlayingProvider of the root layout");
  return context;
};

const usePlayingState = () => {
  const [data, setData] = useState<PlayingData | null>(null);
  const [open, setOpen] = useState(false);
  // Only the last video asked for plays, however the answers arrive
  const latest = useRef(0);
  const play = useCallback((videoId: string, list: string | null, openView = false) => {
    latest.current += 1;
    const request = latest.current;
    if (openView) setOpen(true);
    void fetchPlaying(videoId, list)
      .catch((): PlayingData => ({ ok: false, reason: "upstream", videoId, list: null }))
      .then((next) => {
        if (request === latest.current) setData(next);
      });
  }, []);
  const stop = useCallback(() => {
    latest.current += 1;
    setData(null);
    setOpen(false);
  }, []);
  const value = useMemo(() => ({ play, stop, open, setOpen }), [play, stop, open]);
  return { data, value };
};

const modified = (event: MouseEvent) =>
  event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

/**
 * A tap on a watch page link anywhere plays that video as Playing and stays on the
 * page; any other link closes the full view. A link opened in a new tab works as before.
 */
const usePlayFromLinks = ({ play, setOpen }: Playing) => {
  useEventListener(
    "click",
    (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (!link || event.defaultPrevented || modified(event) || link.target) return;
      const url = new URL(link.href);
      const target = url.origin === location.origin ? watchTarget(url) : null;
      if (!target) {
        setOpen(false);
        return;
      }
      // Before Next's <Link> sees the click, so it does not navigate
      event.preventDefault();
      play(target.videoId, target.list);
    },
    { capture: true },
  );
};

/**
 * Playing for the whole app: one video that keeps playing while the user moves between pages,
 * with the mini bar at the bottom and the full view behind it.
 */
export const PlayingProvider = ({ children }: { children: ReactNode }) => {
  const { data, value } = usePlayingState();
  usePlayFromLinks(value);
  return (
    <PlayingContext.Provider value={value}>
      {children}
      {data && (
        // A new video (or list) starts a new session: a fresh player, queue and Shuffle switch
        <PlayingSession
          key={[data.ok ? data.video.videoId : data.videoId, data.list?.id].join(":")}
          data={data}
          actions={value}
        />
      )}
    </PlayingContext.Provider>
  );
};
