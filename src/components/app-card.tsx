"use client";

import { cn } from "cn";
import { Card } from "konsta/react";
import type { ReactNode } from "react";

/**
 * Konsta's iOS card with an outline: rounded, padded, on the surface colour, with Konsta's own
 * space above and below. Its sides line up with the content around it instead of indenting twice.
 */
export const AppCard = ({ children, className }: { children: ReactNode; className?: string }) => (
  <Card outline className={cn("mx-0!", className)}>
    {children}
  </Card>
);
