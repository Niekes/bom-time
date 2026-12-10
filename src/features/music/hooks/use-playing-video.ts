"use client";

import { createContext, useContext } from "react";

/** What is Playing now, for a list to mark: the video, and whether its sound plays. */
type PlayingVideo = { videoId: string | null; sounding: boolean };

/**
 * Filled by PlayingProvider, apart from usePlaying's actions so only the lists that mark the
 * video follow each play and pause; outside it nothing plays.
 */
export const PlayingVideoContext = createContext<PlayingVideo>({ videoId: null, sounding: false });

export const usePlayingVideo = () => useContext(PlayingVideoContext);
