"use client";

import { List, ListItem } from "konsta/react";
import Link from "next/link";
import type { MouseEvent, ReactNode } from "react";

/**
 * Konsta's iOS list of links, one row each, opened by Next's Link. Pressing a row leaves the
 * focus where it is, so a list that closes on blur still gets the tap. `media` sits before a title,
 * `subtitle` under it; `onPick` hears that a link was opened.
 */
export const AppLinkList = ({
  label,
  links,
  onPick,
}: {
  label: string;
  links: { href: string; title: ReactNode; subtitle?: ReactNode; media?: ReactNode }[];
  onPick?: () => void;
}) => (
  <List
    component="nav"
    aria-label={label}
    className="my-2"
    onMouseDown={(event: MouseEvent) => {
      event.preventDefault();
    }}
  >
    {links.map(({ href, title, subtitle, media }) => (
      // Typed as a string; Konsta renders the component it is given
      <ListItem
        key={href}
        href={href}
        linkComponent={Link as unknown as string}
        title={title}
        subtitle={subtitle}
        media={media}
        onClick={onPick}
      />
    ))}
  </List>
);
