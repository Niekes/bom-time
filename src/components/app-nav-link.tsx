"use client";

import { cn } from "cn";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";

type Props = ComponentProps<typeof Link> & { href: string; exact?: boolean };

/** A link marked as the current page while the user is on it or, unless exact, below it. */
export const AppNavLink = ({ href, exact = false, className, ...props }: Props) => {
  const pathname = usePathname();
  const current = pathname === href || (!exact && pathname.startsWith(`${href}/`));
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={cn("aria-[current=page]:text-primary", className)}
      {...props}
    />
  );
};
