"use client";

import { Search as SearchIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";

import { SearchResults } from "@/app/(shell)/search-results";
import { AppButton } from "@/components/app-button";
import { AppGlass } from "@/components/app-glass";
import { AppSearchbar } from "@/components/app-searchbar";
import { AppSheet } from "@/components/app-sheet";
import { MAX_QUERY_LENGTH } from "@/features/music/api/search-input";

/**
 * The Search (glossary): a glass button at the top right of every page, opening a sheet with the
 * search field in its header and the hits below. Pages put nothing at the top right, and a main
 * page's title and pinned row keep clear of it (the Library's chips only scroll under it); the
 * Playing sheet covers it.
 */
export const Search = () => {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  // The field keeps what it holds itself: a new key gives an empty one after each pick (closing keeps it)
  const [fieldKey, setFieldKey] = useState(0);
  const field = useRef<HTMLDivElement>(null);
  const close = () => {
    setOpen(false);
  };
  const pick = () => {
    close();
    setQuery("");
    setFieldKey((count) => count + 1);
  };
  return (
    <>
      <AppGlass raised className="fixed top-safe right-4 z-40 rounded-full">
        <AppButton
          variant="ghost"
          size="icon"
          className="rounded-full"
          aria-label={t("nav.search")}
          onClick={() => {
            // Opened at once, so the field can take the focus while the tap lasts: iOS shows the keyboard only then
            flushSync(() => {
              setOpen(true);
            });
            field.current?.querySelector("input")?.focus();
          }}
        >
          <SearchIcon className="size-6" />
        </AppButton>
      </AppGlass>
      <AppSheet
        open={open}
        onClose={close}
        label={t("nav.search")}
        closeLabel={t("search.close")}
        middle={
          <div ref={field}>
            <AppSearchbar
              key={fieldKey}
              label={t("nav.search")}
              placeholder={t("search.placeholder")}
              defaultValue=""
              maxLength={MAX_QUERY_LENGTH}
              onChange={setQuery}
              cancel={false}
            />
          </div>
        }
      >
        {/* Loads the Library and the Recipes only once opened */}
        {open && <SearchResults query={query} onPick={pick} />}
      </AppSheet>
    </>
  );
};
