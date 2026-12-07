"use client";

import { Tabbar, TabbarLink, ToolbarPane } from "konsta/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useState } from "react";

import { isCurrentPath } from "@/lib/current-path";

type Tab = { href: string; label: string; exact: boolean; icon: ReactNode };

/**
 * On a touch tap Konsta clicks the link itself (soft navigation), then stops the browser's own click
 * without preventDefault, so the browser followed the href: a full reload, the pill from the left.
 * Konsta's click is untrusted; the trusted one after it gets its default prevented.
 */
export const preventKonstaDoubleClick = () => {
  let konstaClicked = false;
  return (event: { nativeEvent: Pick<Event, "isTrusted">; preventDefault: () => void }) => {
    if (!event.nativeEvent.isTrusted) konstaClicked = true;
    else if (konstaClicked) {
      konstaClicked = false;
      event.preventDefault();
    }
  };
};

/** Konsta's iOS tab bar of glass at the bottom; the current tab is marked by colour and a pill. */
export const AppTabbar = ({ label, tabs }: { label: string; tabs: readonly Tab[] }) => {
  const pathname = usePathname();
  const [onClickCapture] = useState(preventKonstaDoubleClick);
  // A page of no tab (watch, channel, playlist) keeps the tab it was opened from, or the first on a
  // cold load, as on iOS; with none active, Konsta parks the pill off the left edge
  const current = tabs.find(({ href, exact }) => isCurrentPath(pathname, href, exact))?.href;
  const [last, setLast] = useState(current ?? tabs[0]?.href);
  if (current && current !== last) setLast(current);
  return (
    <Tabbar
      labels
      icons
      component="nav"
      aria-label={label}
      // Konsta pads 16px on top of the safe area; take it back so the bar sits on --tabbar-bottom
      className="fixed inset-x-0 bottom-0 [--k-safe-area-bottom:calc(var(--tabbar-bottom)-16px)]"
      onClickCapture={onClickCapture}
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
