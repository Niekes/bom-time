"use client";

import { Tabbar, TabbarLink, ToolbarPane } from "konsta/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, type RefObject, useRef, useState } from "react";

import { isCurrentPath } from "@/lib/current-path";

type Tab = { href: string; label: string; exact: boolean; icon: ReactNode };

/**
 * On a touch tap Konsta clicks the link itself (soft navigation), then stops the browser's own click
 * without preventDefault, so the browser followed the href: a full reload, the pill from the left.
 * Konsta's click is untrusted; the trusted one after it gets its default prevented.
 */
export const preventKonstaDoubleClick = (
  konstaClicked: RefObject<boolean>,
  event: Pick<Event, "isTrusted" | "preventDefault">,
) => {
  if (!event.isTrusted) konstaClicked.current = true;
  else if (konstaClicked.current) {
    konstaClicked.current = false;
    event.preventDefault();
  }
};

/** Konsta's iOS tab bar of glass at the bottom; the current tab is marked by colour and a pill. */
export const AppTabbar = ({ label, tabs }: { label: string; tabs: readonly Tab[] }) => {
  const pathname = usePathname();
  const konstaClicked = useRef(false);
  // A page of no tab (watch, channel, playlist) keeps the tab it was opened from, as on iOS;
  // with none current, Konsta parks the pill off the left edge
  const current = tabs.find(({ href, exact }) => isCurrentPath(pathname, href, exact))?.href;
  const [last, setLast] = useState(current);
  if (current && current !== last) setLast(current);
  return (
    <Tabbar
      labels
      icons
      component="nav"
      aria-label={label}
      className="fixed inset-x-0 bottom-0"
      onClickCapture={(event) => {
        preventKonstaDoubleClick(konstaClicked, event.nativeEvent);
      }}
    >
      <ToolbarPane>
        {tabs.map(({ href, label: name, icon }) => {
          const active = href === (current ?? last);
          return (
            <TabbarLink
              key={href}
              // Typed as a div; the props reach Konsta's Link, which renders Next's
              linkProps={{
                component: Link,
                href,
                "aria-current": href === current ? "page" : undefined,
              }}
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
