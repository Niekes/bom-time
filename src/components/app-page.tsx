import { cn } from "cn";
import type { ReactNode } from "react";

import { AppBackButton } from "@/components/app-back-button";
import { AppGlass } from "@/components/app-glass";
import { AppSkeleton } from "@/components/app-skeleton";

/**
 * A page under its title (null: still loading). A main page shows the title large, with `pinned`
 * (chips, a search box) below it staying at the top on glass. A subpage (`back`: where the ‹ leads
 * when there is nothing to go back to) shows it in a glass bar at the top (docs/adr/0013).
 */
export const AppPage = ({
  title,
  back,
  pinned,
  className,
  children,
}: {
  title: string | null;
  back?: string;
  pinned?: ReactNode;
  className?: string;
  children?: ReactNode;
}) => (
  <>
    {back && (
      <AppGlass className="sticky top-[env(safe-area-inset-top,0px)] z-10 border-b border-border/50">
        <header className="mx-auto flex h-11 max-w-5xl items-center px-1">
          <AppBackButton fallback={back} />
          {title === null ? (
            <AppSkeleton className="mx-auto h-4 w-32" />
          ) : (
            <h1 className="min-w-0 flex-1 truncate text-center font-semibold">{title}</h1>
          )}
          {/* Balances the ‹, so the title sits in the middle */}
          <span className="size-11 shrink-0" />
        </header>
      </AppGlass>
    )}
    <section className={cn("mx-auto w-full max-w-3xl flex-1 p-4 lg:p-8", className)}>
      {!back && title !== null && (
        <h1 className="mb-4 text-2xl font-bold text-foreground lg:text-3xl">{title}</h1>
      )}
      {pinned && (
        <AppGlass className="sticky top-[env(safe-area-inset-top,0px)] z-10 -mx-4 mb-4 px-4 py-2 lg:-mx-8 lg:px-8">
          {pinned}
        </AppGlass>
      )}
      {children}
    </section>
  </>
);
