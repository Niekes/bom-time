"use client";

import { Badge } from "konsta/react";
import type { ReactNode } from "react";

// Konsta's white text would vanish on the dark theme's light primary
const PRIMARY = { bg: "bg-primary", text: "text-primary-foreground" };
const MUTED = { bg: "bg-muted", text: "text-muted-foreground" };

/**
 * Konsta's badge (ADR 0014): a pill saying a state, in the primary colour, or muted for one still
 * on its way. Its regular size: the small one fits a count, not words.
 */
export const AppBadge = ({ muted = false, children }: { muted?: boolean; children: ReactNode }) => (
  <Badge colors={muted ? MUTED : PRIMARY}>{children}</Badge>
);
