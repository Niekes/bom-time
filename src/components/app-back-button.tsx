"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

/** The ‹ at the top left of a subpage: back to where the user came from, else to `fallback`. */
export const AppBackButton = ({ fallback }: { fallback: string }) => {
  const t = useTranslations();
  const router = useRouter();
  return (
    <button
      type="button"
      aria-label={t("nav.back")}
      className="flex size-11 shrink-0 items-center justify-center text-primary"
      onClick={() => {
        // shortcut: any earlier entry counts, even another site's; track in-app navigations if that bites
        if (window.history.length > 1) router.back();
        else router.replace(fallback);
      }}
    >
      {/* Lucide chevron-left (ISC) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-7"
      >
        <path d="m15 18-6-6 6-6" />
      </svg>
    </button>
  );
};
