"use client";

import { Card } from "konsta/react";
import type { ReactNode } from "react";

/**
 * Konsta's iOS card with an outline: rounded, padded, on the surface colour, with Konsta's own
 * space above and below. Its sides line up with the content around it instead of indenting twice.
 */
export const AppCard = ({ children }: { children: ReactNode }) => (
  <Card outline className="mx-0!">
    {children}
  </Card>
);
