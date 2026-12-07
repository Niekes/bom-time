import { cn } from "cn";
import type { ReactNode } from "react";

import { AppGlass } from "@/components/app-glass";
import { AppNavbar } from "@/components/app-navbar";
import { AppSkeleton } from "@/components/app-skeleton";

/**
 * A page under its title (null: still loading). A main page shows the title large, with `pinned`
 * (chips, a search box) below it staying at the top on glass, under the navbar on a subpage. A subpage (`back`: where the ‹ leads
 * when there is nothing to go back to; with `up` always) shows it in Konsta's navbar (docs/adr/0013, 0014).
 * Scrolled content shows blurred behind the status bar: on a main page through a strip of glass,
 * on a subpage through the navbar, which blurs behind it itself. Every page shares one width;
 * only the sign-in and sign-up pages narrow it.
 */
export const AppPage = ({
  title,
  back,
  up,
  pinned,
  className,
  children,
}: {
  title: string | null;
  back?: string;
  up?: boolean;
  pinned?: ReactNode;
  className?: string;
  children?: ReactNode;
}) => (
  <>
    {!back && <AppGlass className="fixed inset-x-0 top-0 z-30 h-[env(safe-area-inset-top,0px)]" />}
    {back && (
      <AppNavbar
        back={back}
        up={up ?? false}
        title={title === null ? <AppSkeleton className="h-4 w-32" /> : <h1>{title}</h1>}
      />
    )}
    <section
      className={cn("mx-auto w-full max-w-5xl flex-1 p-4 lg:p-8", !back && "mt-safe", className)}
    >
      {!back && title !== null && (
        <h1 className="mb-4 text-[34px] leading-tight font-bold text-foreground">{title}</h1>
      )}
      {pinned && (
        <AppGlass
          className={cn(
            "sticky z-10 -mx-4 mb-4 px-4 py-2 lg:-mx-8 lg:px-8",
            // On a subpage it sticks under the navbar, as tall as Konsta's iOS one
            back ? "top-[calc(max(16px,var(--k-safe-area-top))+44px)]" : "top-safe",
          )}
        >
          {pinned}
        </AppGlass>
      )}
      {children}
    </section>
  </>
);
