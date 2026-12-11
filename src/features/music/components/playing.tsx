"use client";

import { useEventListener } from "ahooks";
import { type ReactNode, useCallback, useMemo, useRef, useState } from "react";

import { localPlaying } from "@/features/music/api/local-copy-store";
import { fetchPlaying } from "@/features/music/api/saved-progress";
import { PlayingSession } from "@/features/music/components/playing-session";
import { PlayingContext } from "@/features/music/hooks/use-playing";
import { PlayingVideoContext } from "@/features/music/hooks/use-playing-video";
import type { Playing, PlayingData } from "@/features/music/types/playing";
import { LOCAL_LIST } from "@/features/music/utils/offline";
import { watchTarget } from "@/features/music/utils/paths";

/** The video asked for, and the details that arrived for it (or the list's video before). */
type Current = { videoId: string; list: string | null; data: PlayingData | null };

const usePlayingState = () => {
  const [current, setCurrent] = useState<Current | null>(null);
  const [open, setOpen] = useState(false);
  const [sounding, setSounding] = useState(false);
  // Only the last video asked for plays, however the answers arrive
  const latest = useRef(0);
  const play = useCallback((videoId: string, list: string | null, openView = false) => {
    latest.current += 1;
    const request = latest.current;
    if (openView) setOpen(true);
    // The player starts now; the details follow. Within a list the last video's keep its queue
    setCurrent((last) => ({ videoId, list, data: last?.list === list ? last.data : null }));
    // Offline (or the server failing) a Local Copy still plays; the phone's own list never asks
    const failed = (): PlayingData => ({ ok: false, reason: "upstream", videoId, list: null });
    const fromPhone = () => localPlaying(videoId, list).then((local) => local ?? failed(), failed);
    void (list === LOCAL_LIST ? fromPhone() : fetchPlaying(videoId, list).catch(fromPhone)).then(
      (next) => {
        if (request === latest.current) setCurrent((last) => last && { ...last, data: next });
      },
    );
  }, []);
  const stop = useCallback(() => {
    latest.current += 1;
    setCurrent(null);
    setOpen(false);
    setSounding(false);
  }, []);
  const value = useMemo(() => ({ play, stop, open, setOpen }), [play, stop, open]);
  const videoId = current?.videoId ?? null;
  const now = useMemo(() => ({ videoId, sounding }), [videoId, sounding]);
  return { current, value, now, setSounding };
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
  const { current, value, now, setSounding } = usePlayingState();
  usePlayFromLinks(value);
  return (
    <PlayingContext.Provider value={value}>
      <PlayingVideoContext.Provider value={now}>
        {children}
        {current && (
          // A new list starts a new session (a fresh queue and Shuffle switch); within a list the
          // next video plays in the same player, as iOS needs on a locked phone
          <PlayingSession
            key={current.list ?? ""}
            videoId={current.videoId}
            data={current.data}
            actions={value}
            onSound={setSounding}
          />
        )}
      </PlayingVideoContext.Provider>
    </PlayingContext.Provider>
  );
};
