"use client";

import { useTranslations } from "next-intl";

import { AppButton } from "@/components/app-button";
import { useUpdate } from "@/features/update/hooks/use-update";

/** Offers a waiting Update at the bottom of every page; the status region is there from the start so screen readers announce it. */
export const UpdateBar = ({ build }: { build: string | undefined }) => {
  const t = useTranslations("update");
  const apply = useUpdate(build);
  return (
    <output className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom))] max-md:bottom-[calc(3rem+env(safe-area-inset-bottom,0px))]">
      {apply && (
        <AppButton className="pointer-events-auto" onClick={apply}>
          {t("apply")}
        </AppButton>
      )}
    </output>
  );
};
