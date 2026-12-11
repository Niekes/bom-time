"use client";

import { List, ListItem } from "konsta/react";
import Link from "next/link";
import type { MouseEvent, ReactNode } from "react";

/**
 * Konsta's iOS list of links, one row each, opened by Next's Link. Pressing a row leaves the
 * focus where it is, so a list that closes on blur still gets the tap. `media` sits before a title,
 * `subtitle` under it; `onPick` hears that a link was opened. `oneLine` keeps the title and the
 * subtitle to a line each, cut off with an ellipsis.
 */
export const AppLinkList = ({
  label,
  links,
  onPick,
  oneLine = false,
}: {
  label: string;
  links: { href: string; title: ReactNode; subtitle?: ReactNode; media?: ReactNode }[];
  onPick?: () => void;
  oneLine?: boolean;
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
        subtitle={
          oneLine && subtitle ? <span className="block truncate">{subtitle}</span> : subtitle
        }
        media={media}
        // The row and the title shrink below their text, so the title's own ellipsis shows
        innerClassName={oneLine ? "min-w-0" : ""}
        titleWrapClassName={oneLine ? "*:first:truncate" : ""}
        onClick={onPick}
      />
    ))}
  </List>
);
