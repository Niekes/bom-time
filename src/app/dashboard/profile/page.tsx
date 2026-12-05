import { useTranslations } from "next-intl";

import { AppPage } from "@/components/app-page";
import { PasskeyList } from "@/features/profile/components/passkey-list";
import { ProfilePanel } from "@/features/profile/components/profile-panel";

const ProfilePage = () => {
  const t = useTranslations();
  return (
    <AppPage title={t("profile.title")}>
      <ProfilePanel />
      <PasskeyList />
    </AppPage>
  );
};

export default ProfilePage;
