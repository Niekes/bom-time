"use client";

import { BlockTitle } from "konsta/react";
import { type ReactNode, useId } from "react";

/** Konsta's iOS block title, flush with the content below instead of its own inset spacing. */
export const AppSectionTitle = ({
  component = "h2",
  id,
  children,
}: {
  component?: "h2" | "legend";
  id?: string;
  children: ReactNode;
}) => (
  <BlockTitle component={component} id={id} className="mt-0! mb-2! px-0!">
    {children}
  </BlockTitle>
);

/** A titled part of a page: its headline, then its content. */
export const AppSection = ({ title, children }: { title: string; children: ReactNode }) => {
  const id = useId();
  return (
    <section aria-labelledby={id} className="mt-8">
      <AppSectionTitle id={id}>{title}</AppSectionTitle>
      {children}
    </section>
  );
};
