import { getTranslations } from "next-intl/server";

import { SignOutButton } from "@/app/(shell)/dashboard/sign-out-button";
import { AppPage } from "@/components/app-page";
import { BuildInfo } from "@/features/profile/components/build-info";
import { PasskeyList } from "@/features/profile/components/passkey-list";
import { ProfilePanel } from "@/features/profile/components/profile-panel";
import { SkipCategoriesList } from "@/features/profile/components/skip-categories-list";
import { WeatherKeySection } from "@/features/weather/components/weather-key-section";
import { hasWeatherKey } from "@/features/weather/server/weather";
import { getUser } from "@/lib/db/queries";
import { DEFAULT_THEME, isTheme } from "@/lib/theme";

const ProfilePage = async () => {
  const [t, user] = await Promise.all([getTranslations(), getUser()]);
  const weatherKeySaved = user ? await hasWeatherKey(user.id) : false;
  return (
    <AppPage title={t("profile.title")}>
      <ProfilePanel theme={isTheme(user?.theme) ? user.theme : DEFAULT_THEME} />
      <SkipCategoriesList initial={user?.skipCategories ?? []} />
      <WeatherKeySection saved={weatherKeySaved} />
      <PasskeyList />
      <SignOutButton />
      {/* Set by `pnpm build`, never a secret (docs/adr/0008) */}
      <BuildInfo page={process.env.NEXT_DEPLOYMENT_ID} />
    </AppPage>
  );
};

export default ProfilePage;
