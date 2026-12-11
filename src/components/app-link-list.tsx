"use client";

import { List, ListItem } from "konsta/react";
import Link from "next/link";
import type { MouseEvent, ReactNode } from "react";

/**
 * Konsta's iOS list of links, one row each, opened by Next's Link. Pressing a row leaves the
 * focus where it is, so a list that closes on blur still gets the tap. `media` sits before a title.
 */
export const AppLinkList = ({
  label,
  links,
}: {
  label: string;
  links: { href: string; title: string; media?: ReactNode }[];
}) => (
  <List
    component="nav"
    aria-label={label}
    className="my-2"
    onMouseDown={(event: MouseEvent) => {
      event.preventDefault();
    }}
  >
    {links.map(({ href, title, media }) => (
      // Typed as a string; Konsta renders the component it is given
      <ListItem
        key={href}
        href={href}
        linkComponent={Link as unknown as string}
        title={title}
        media={media}
      />
    ))}
  </List>
);
