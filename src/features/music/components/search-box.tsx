"use client";

import Form from "next/form";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { AppButton } from "@/components/app-button";
import { AppInput } from "@/components/app-input";
import { ROUTES } from "@/const/routes";
import { MAX_QUERY_LENGTH } from "@/features/music/api/search-input";

/** The search box on every Music page; a pasted YouTube link opens that video (see the search page). */
export const SearchBox = () => {
  const t = useTranslations();
  const query = useSearchParams().get("q") ?? "";
  return (
    <search className="mx-auto block w-full max-w-5xl px-4 pt-4">
      <Form action={ROUTES.musicSearch} className="flex items-end gap-2">
        <div className="flex-1">
          <AppInput
            key={query}
            type="search"
            name="q"
            required
            maxLength={MAX_QUERY_LENGTH}
            defaultValue={query}
            label={t("music.search")}
            placeholder={t("music.searchPlaceholder")}
          />
        </div>
        <AppButton type="submit">{t("music.search")}</AppButton>
      </Form>
    </search>
  );
};
