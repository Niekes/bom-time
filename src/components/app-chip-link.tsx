"use client";

import { Chip } from "konsta/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { isCurrentPath } from "@/lib/current-path";

/**
 * A chip that looks like a filter but opens a page: outlined, filled while current. It replaces
 * the history entry, so switching chips adds no back step (docs/adr/0013).
 */
export const AppChipLink = ({ href, children }: { href: string; children: ReactNode }) => {
  const active = isCurrentPath(usePathname(), href, true);
  return (
    <Link
      href={href}
      replace
      aria-current={active ? "page" : undefined}
      // 44px tap target around Konsta's 28px iOS chip
      className="flex min-h-11 shrink-0 items-center rounded-full"
    >
      <Chip
        component="span"
        outline={!active}
        colors={{ fillBgIos: "bg-primary", fillTextIos: "text-primary-foreground" }}
        className="h-9 px-4 font-medium"
      >
        {children}
      </Chip>
    </Link>
  );
};
