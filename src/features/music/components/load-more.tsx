"use client";

import type { UseInfiniteQueryResult } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

import { AppButton } from "@/components/app-button";

type Props = {
  query: Pick<
    UseInfiniteQueryResult,
    "hasNextPage" | "isFetchingNextPage" | "isFetchNextPageError" | "fetchNextPage"
  >;
};

/** Below a paged list: "Mehr laden" while there is more, and the message when a page fails. */
export const LoadMore = ({ query }: Props) => {
  const t = useTranslations();
  return (
    <>
      {query.isFetchNextPageError && (
        <p role="alert" className="mt-6">
          {t("music.upstream")}
        </p>
      )}
      {query.hasNextPage && (
        <AppButton
          variant="outline"
          className="mt-6"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {t("music.loadMore")}
        </AppButton>
      )}
    </>
  );
};
