import { getTranslations } from "next-intl/server";

import { LibraryChips } from "@/app/(shell)/music/library/library-chips";
import { AppPage } from "@/components/app-page";
import { SubscriptionsPanel } from "@/features/music/components/subscriptions-panel";

const SubscriptionsPage = async () => {
  const t = await getTranslations();
  return (
    <AppPage title={t("music.subscriptions")} pinned={<LibraryChips />}>
      <SubscriptionsPanel />
    </AppPage>
  );
};

export default SubscriptionsPage;
