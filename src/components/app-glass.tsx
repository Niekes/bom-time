"use client";

import { cn } from "cn";
import { Glass } from "konsta/react";
import type { ComponentProps } from "react";

/**
 * Konsta's iOS glass, for what Konsta has no bar for (the mini bar, the pinned row, the status-bar
 * strip). Its look is set once, by the --color-ios-*-glass tokens in globals.css (docs/adr/0014).
 */
export const AppGlass = ({ className, ...props }: Omit<ComponentProps<"div">, "ref">) => (
  <Glass
    // A flat pane: no light-following highlight, no edge shadow; touch-auto, as Konsta's
    // touch-none would stop the page from scrolling when a drag starts on the glass
    highlight={false}
    colors={{ shadowIos: "" }}
    className={cn("touch-auto!", className)}
    {...props}
  />
);
