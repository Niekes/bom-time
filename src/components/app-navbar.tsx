"use client";

import { Navbar, NavbarBackLink } from "konsta/react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

/**
 * Konsta's iOS navbar of a subpage: the ‹ at the top left goes back to where the user came from,
 * else to `back`; with `up`, always to `back`. The title sits in the middle.
 */
export const AppNavbar = ({
  title,
  back,
  up = false,
}: {
  title: ReactNode;
  back: string;
  up?: boolean;
}) => {
  const t = useTranslations();
  const router = useRouter();
  return (
    <Navbar
      centerTitle
      // Konsta blurs only 2px behind the title; AppGlass's blur, faded out like Konsta's own
      bgClassName="backdrop-blur-lg mask-b-from-50% mask-b-to-100%"
      title={title}
      titleClassName="max-w-[60vw] truncate"
      left={
        <NavbarBackLink
          component="button"
          type="button"
          aria-label={t("nav.back")}
          onClick={() => {
            // shortcut: any earlier entry counts, even another site's; track in-app navigations if that bites
            if (up) router.push(back);
            else if (window.history.length > 1) router.back();
            else router.replace(back);
          }}
        />
      }
    />
  );
};
