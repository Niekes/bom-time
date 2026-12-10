import { getTranslations } from "next-intl/server";

import { AppPage } from "@/components/app-page";
import { WeatherPanel } from "@/features/weather/components/weather-panel";
import { hasWeatherKey } from "@/features/weather/server/weather";
import { getUser } from "@/lib/db/queries";

/** Home: the Weather; the Favourites and history live in the Library. */
const MusicPage = async () => {
  const [t, user] = await Promise.all([getTranslations(), getUser()]);
  const hasKey = user ? await hasWeatherKey(user.id) : false;
  return (
    <AppPage title={t("nav.home")}>
      <WeatherPanel hasKey={hasKey} />
    </AppPage>
  );
};

export default MusicPage;
