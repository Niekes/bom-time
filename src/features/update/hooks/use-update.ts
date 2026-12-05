"use client";

import { useEventListener, useInterval, useMount } from "ahooks";
import { useRef, useState } from "react";

import { fetchJson } from "@/lib/fetch-json";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

const mediaPlaying = () =>
  [...document.querySelectorAll<HTMLMediaElement>("video, audio")].some((media) => !media.paused);

/**
 * Looks for an Update and reloads into it as soon as that interrupts no one: no video playing,
 * and the app hidden or without input for a minute (docs/adr/0008). Returns the reload
 * while the Update must wait for the user, so the app can offer it; otherwise null. `thisBuild`
 * is the deployment ID this page was rendered with.
 */
export const useUpdate = (thisBuild: string | undefined): (() => void) | null => {
  const [waiting, setWaiting] = useState(false);
  const lastInput = useRef(Number.NEGATIVE_INFINITY);
  const enabled = process.env.NODE_ENV === "production" && Boolean(thisBuild);

  const apply = () => {
    history.go(0);
  };
  // A playing video is busy even while hidden: picture-in-picture hides the page
  const busy = () =>
    mediaPlaying() || (!document.hidden && Date.now() - lastInput.current < MINUTE);
  const tryApply = (ready: boolean) => {
    if (ready && !busy()) apply();
  };
  const check = () => {
    if (!enabled) return;
    void fetchJson<{ id: string }>("/api/version", { cache: "no-store" })
      .then(({ id }) => {
        if (id === thisBuild) return;
        setWaiting(true);
        tryApply(true);
      })
      // Offline or mid-deploy: the next check tries again
      .catch(() => undefined);
  };

  useMount(check);
  useInterval(check, enabled ? HOUR : undefined);
  useInterval(
    () => {
      tryApply(waiting);
    },
    waiting ? MINUTE : undefined,
  );
  useEventListener("online", check);
  useEventListener(
    ["keydown", "pointerdown", "wheel"],
    () => {
      lastInput.current = Date.now();
    },
    { capture: true, passive: true },
  );
  useEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) tryApply(waiting);
      else check();
    },
    { target: () => document },
  );

  return waiting ? apply : null;
};
