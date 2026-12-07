import { cn } from "cn";
import type { ComponentProps } from "react";

/**
 * Frosted glass: what lies behind shows through blurred. The one place the app's glass is
 * styled; the bars and the mini bar sit inside it. Opaque for users who reduce transparency.
 */
export const AppGlass = ({ className, ...props }: ComponentProps<"div">) => (
  <div
    className={cn(
      "bg-background/70 backdrop-blur-xl backdrop-saturate-150 [@media(prefers-reduced-transparency:reduce)]:bg-background",
      className,
    )}
    {...props}
  />
);
