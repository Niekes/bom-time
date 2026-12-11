import { cn } from "cn";
import type { ReactNode } from "react";

import { AppGlass } from "@/components/app-glass";
import { AppNavbar } from "@/components/app-navbar";
import { AppSkeleton } from "@/components/app-skeleton";

/**
 * A page under its title (null: still loading, or a main page that shows none, as sign-in). A
 * main page shows the title large, with `pinned`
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
    {!back && <AppGlass className="fixed inset-x-0 top-0 z-30 h-(--k-safe-area-top)" />}
    {back && (
      <AppNavbar
        back={back}
        up={up ?? false}
        title={title === null ? <AppSkeleton className="h-4 w-32" /> : <h1>{title}</h1>}
      />
    )}
    <section
      className={cn(
        "mx-auto w-full max-w-5xl flex-1 px-4 pb-4 lg:px-8 lg:pb-8",
        // A main page's title starts on the top gap itself, level with a subpage's navbar
        back ? "pt-4 lg:pt-8" : "mt-safe",
        className,
      )}
    >
      {!back && title !== null && (
        <h1 className="mb-4 pr-14 text-[34px] leading-tight font-bold text-foreground">{title}</h1>
      )}
      {pinned && (
        <AppGlass
          className={cn(
            "sticky z-10 -mx-4 mb-4 px-4 py-2 lg:-mx-8 lg:px-8",
            // On a subpage it sticks under the navbar: the top gap and Konsta's 44px iOS row
            // A main page's row sticks beside the Search button: keep clear of it
            back ? "top-[calc(var(--k-safe-area-top)+44px)]" : "top-safe pr-16 lg:pr-16",
          )}
        >
          {pinned}
        </AppGlass>
      )}
      {children}
    </section>
  </>
);
