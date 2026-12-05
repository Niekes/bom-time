import type { ComponentProps } from "react";

import { Skeleton } from "@/components/ui/skeleton";

/** A pulsing placeholder for content that is still loading; hidden from screen readers. */
export const AppSkeleton = (props: ComponentProps<typeof Skeleton>) => (
  <Skeleton aria-hidden {...props} />
);
