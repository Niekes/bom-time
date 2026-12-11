import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

/** Says "loading" to screen readers around placeholders, which are hidden from them. */
export const AppLoading = ({ children }: { children: ReactNode }) => {
  const t = useTranslations();
  return (
    <output className="block">
      <span className="sr-only">{t("loading")}</span>
      {children}
    </output>
  );
};
