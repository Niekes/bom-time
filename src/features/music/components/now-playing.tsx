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

import { fetchNowPlaying } from "@/features/music/api/saved-progress";
import { NowPlayingSession } from "@/features/music/components/now-playing-session";
import type { NowPlaying, NowPlayingData } from "@/features/music/types/now-playing";
import { watchTarget } from "@/features/music/utils/paths";

const NowPlayingContext = createContext<NowPlaying | null>(null);

/** Now Playing (glossary) for components inside Music. */
export const useNowPlaying = () => {
  const context = useContext(NowPlayingContext);
  if (!context) throw new Error("useNowPlaying needs the NowPlayingProvider of the Music layout");
  return context;
};

const useNowPlayingState = () => {
  const [data, setData] = useState<NowPlayingData | null>(null);
  const [open, setOpen] = useState(false);
  // Only the last video asked for plays, however the answers arrive
  const latest = useRef(0);
  const play = useCallback((videoId: string, list: string | null, openView = false) => {
    latest.current += 1;
    const request = latest.current;
    if (openView) setOpen(true);
    void fetchNowPlaying(videoId, list)
      .catch((): NowPlayingData => ({ ok: false, reason: "upstream", videoId, list: null }))
      .then((next) => {
        if (request === latest.current) setData(next);
      });
  }, []);
  const value = useMemo(() => ({ play, open, setOpen }), [play, open]);
  return { data, value };
};

const modified = (event: MouseEvent) =>
  event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

/**
 * A tap on a watch page link anywhere in Music plays that video as Now Playing and stays on the
 * page; any other link closes the full view. A link opened in a new tab works as before.
 */
const usePlayFromLinks = ({ play, setOpen }: NowPlaying) => {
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
 * Now Playing for all of Music: one video that keeps playing while the user moves between Music
 * pages, with the mini bar at the bottom and the full view behind it.
 */
export const NowPlayingProvider = ({ children }: { children: ReactNode }) => {
  const { data, value } = useNowPlayingState();
  usePlayFromLinks(value);
  return (
    <NowPlayingContext.Provider value={value}>
      {children}
      {data && (
        // A new video (or list) starts a new session: a fresh player, queue and Shuffle switch
        <NowPlayingSession
          key={[data.ok ? data.video.videoId : data.videoId, data.list?.id].join(":")}
          data={data}
          nowPlaying={value}
        />
      )}
    </NowPlayingContext.Provider>
  );
};
