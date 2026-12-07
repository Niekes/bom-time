"use client";

import { App } from "konsta/react";
import type { ReactNode } from "react";

import { AppToast } from "@/components/app-toast";

/**
 * The wrapper around the whole app: Konsta's iOS theme with its safe areas, for Konsta and shadcn
 * components alike (docs/adr/0014). Dark follows the system through the CSS dark variant.
 */
export const AppRoot = ({ children }: { children: ReactNode }) => (
  <App theme="ios" safeAreas className="flex flex-1 flex-col">
    {children}
    <AppToast />
  </App>
);
