import { getTranslations } from "next-intl/server";

import { SignOutButton } from "@/app/(shell)/dashboard/sign-out-button";
import { AppPage } from "@/components/app-page";
import { PasskeyList } from "@/features/profile/components/passkey-list";
import { ProfilePanel } from "@/features/profile/components/profile-panel";
import { SkipCategoriesList } from "@/features/profile/components/skip-categories-list";
import { getUser } from "@/lib/db/queries";

const ProfilePage = async () => {
  const [t, user] = await Promise.all([getTranslations(), getUser()]);
  return (
    <AppPage title={t("profile.title")}>
      <ProfilePanel />
      <SkipCategoriesList initial={user?.skipCategories ?? []} />
      <PasskeyList />
      <SignOutButton />
    </AppPage>
  );
};

export default ProfilePage;
