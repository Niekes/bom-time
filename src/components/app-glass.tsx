"use client";

import { cn } from "cn";
import { Glass } from "konsta/react";
import type { ComponentProps } from "react";

type Props = Omit<ComponentProps<"div">, "ref"> & {
  /** The mini bar: floats like the tab bar */
  raised?: boolean;
};

/**
 * Konsta's iOS glass, for what Konsta has no bar for (the mini bar, the pinned row, the status-bar
 * strip). Its look is set once, by the --color-ios-*-glass tokens in globals.css (docs/adr/0014);
 * flat, or raised with Konsta's highlight and shadow for a floating bar.
 */
export const AppGlass = ({ raised = false, className, ...props }: Props) => (
  <Glass
    // Flat unless raised: no highlight, no edge shadow under the status bar or pinned row;
    // touch-auto, as Konsta's touch-none would stop the page from scrolling when a drag starts on the glass
    highlight={raised}
    colors={raised ? {} : { shadowIos: "" }}
    className={cn("touch-auto!", className)}
    {...props}
  />
);
