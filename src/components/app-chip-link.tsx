"use client";

import { Chip } from "konsta/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { isCurrentPath } from "@/lib/current-path";

/**
 * A chip that looks like a filter but opens a page: outlined, filled while current. It replaces
 * the history entry, so switching chips adds no back step (docs/adr/0013); `replace={false}` for a
 * chip that leads out of its row, so back returns to it.
 */
export const AppChipLink = ({
  href,
  active,
  replace = true,
  children,
}: {
  href: string;
  /** Current; by default when the user is on `href` */
  active?: boolean;
  replace?: boolean;
  children: ReactNode;
}) => {
  const pathname = usePathname();
  const current = active ?? isCurrentPath(pathname, href, true);
  return (
    <Link
      href={href}
      replace={replace}
      aria-current={current ? "page" : undefined}
      // 44px tap target around Konsta's 28px iOS chip
      className="flex min-h-11 shrink-0 items-center rounded-full"
    >
      <Chip
        component="span"
        outline={!current}
        colors={{ fillBgIos: "bg-primary", fillTextIos: "text-primary-foreground" }}
        className="h-9 px-4 font-medium"
      >
        {children}
      </Chip>
    </Link>
  );
};
