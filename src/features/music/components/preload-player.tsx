"use client";

import { useEffect } from "react";

import { loadShaka } from "@/features/music/utils/shaka";

// Once the page's own requests are out of the way
const AFTER_MS = 2000;

/** Downloads the player a moment after a Music page opens, so a first tap does not wait for it. */
export const PreloadPlayer = () => {
  useEffect(() => {
    const timer = setTimeout(() => {
      // A failed download is retried when the player starts
      loadShaka().catch(() => undefined);
    }, AFTER_MS);
    return () => {
      clearTimeout(timer);
    };
  }, []);
  return null;
};
