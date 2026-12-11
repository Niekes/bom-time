"use client";

import { useNetwork } from "ahooks";
import { cn } from "cn";
import { Card } from "konsta/react";
import { type ReactNode, useId } from "react";

import { AppSkeleton } from "@/components/app-skeleton";

/**
 * A Tile on Home: its heading over Konsta's outlined card, 4:3, so its content, its notices and
 * the placeholder while it loads all take the same room; only text too big for it, on a narrow
 * screen or zoomed in, makes it taller. Its content brings its own padding. Not there Offline,
 * like everything on Home.
 */
export const AppTile = ({
  title,
  loading = false,
  className,
  children,
}: {
  title: string;
  loading?: boolean;
  className?: string | undefined;
  children?: ReactNode;
}) => {
  const id = useId();
  const { online } = useNetwork();
  if (online === false) return null;
  return (
    <section aria-labelledby={id} className="mb-8 grid gap-3">
      <h2 id={id} className="text-lg font-semibold">
        {title}
      </h2>
      <Card
        outline
        contentWrap={false}
        aria-busy={loading}
        // Clipped, not hidden like Konsta's card: 4:3 then gives way to content that needs more,
        // as long as that content asks for min-h-full, not h-full
        className={cn("relative mx-0! aspect-4/3 overflow-clip!", className)}
      >
        {loading ? <AppSkeleton className="size-full rounded-none" /> : children}
      </Card>
    </section>
  );
};

/** A Tile's notice, centred in its whole room, for when it has nothing else to show. */
export const AppTileNotice = ({ children }: { children: ReactNode }) => (
  <div className="grid min-h-full place-content-center p-4 text-center text-sm">{children}</div>
);
