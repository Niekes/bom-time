"use client";

import { createContext, useContext } from "react";

import type { Playing } from "@/features/music/types/playing";

/** Filled by PlayingProvider; on its own, so a list can read it without importing the player. */
export const PlayingContext = createContext<Playing | null>(null);

/** Playing (glossary), for any component on a page. */
export const usePlaying = () => {
  const context = useContext(PlayingContext);
  if (!context) throw new Error("usePlaying needs the PlayingProvider of the root layout");
  return context;
};
