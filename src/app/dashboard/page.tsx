import { getTranslations } from "next-intl/server";

import { AppPage } from "@/components/app-page";
import { getUser } from "@/lib/db/queries";

const HomePage = async () => {
  const [user, t] = await Promise.all([getUser(), getTranslations()]);
  // src/proxy.ts guarantees a session here
  return <AppPage title={t("home.greeting", { name: user?.name ?? "" })} />;
};

export default HomePage;
