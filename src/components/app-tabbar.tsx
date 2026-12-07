"use client";

import { Tabbar, TabbarLink, ToolbarPane } from "konsta/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { isCurrentPath } from "@/lib/current-path";

type Tab = { href: string; label: string; exact: boolean; icon: ReactNode };

/** Konsta's iOS tab bar of glass at the bottom; the current tab is marked by colour and a pill. */
export const AppTabbar = ({ label, tabs }: { label: string; tabs: readonly Tab[] }) => {
  const pathname = usePathname();
  return (
    <Tabbar labels icons component="nav" aria-label={label} className="fixed inset-x-0 bottom-0">
      <ToolbarPane>
        {tabs.map(({ href, label: name, exact, icon }) => {
          const active = isCurrentPath(pathname, href, exact);
          return (
            <TabbarLink
              key={href}
              // Typed as a div; the props reach Konsta's Link, which renders Next's
              linkProps={{ component: Link, href, "aria-current": active ? "page" : undefined }}
              active={active}
              icon={icon}
              label={name}
            />
          );
        })}
      </ToolbarPane>
    </Tabbar>
  );
};
