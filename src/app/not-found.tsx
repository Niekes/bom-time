import Link from "next/link";
import { useTranslations } from "next-intl";

import { AppPage } from "@/components/app-page";
import { ROUTES } from "@/const/routes";

const NotFoundPage = () => {
  const t = useTranslations();
  return (
    <AppPage title={t("errors.notFound")}>
      <Link href={ROUTES.home} className="underline">
        {t("errors.toStart")}
      </Link>
    </AppPage>
  );
};

export default NotFoundPage;
