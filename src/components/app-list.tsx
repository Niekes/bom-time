"use client";

import { List, ListButton, ListItem } from "konsta/react";
import type { ReactNode } from "react";

/** Konsta's iOS inset list. `!`: its inset ml-/mr-safe-4 would win over a plain m-0. */
export const AppList = ({ children }: { children: ReactNode }) => (
  <List strong inset className="m-0!">
    {children}
  </List>
);

/** One row: a title, an optional line below it, and something at its end (a button). */
export const AppListItem = ({
  title,
  subtitle,
  after,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  after?: ReactNode;
}) => <ListItem title={title} subtitle={subtitle} after={after} />;

/** A whole row as a button, red when it ends something. */
export const AppListButton = ({
  onClick,
  disabled,
  destructive = false,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  destructive?: boolean;
  children: ReactNode;
}) => (
  <ListButton
    // Konsta puts its own props on the <li>; linkProps reach the <button> inside
    linkProps={{ onClick, disabled }}
    className="has-disabled:opacity-50"
    colors={destructive ? { textIos: "text-destructive", bgIos: "active:bg-destructive/15" } : {}}
  >
    {children}
  </ListButton>
);
