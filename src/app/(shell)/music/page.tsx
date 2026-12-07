import { getTranslations } from "next-intl/server";

import { AppPage } from "@/components/app-page";
import { RecentlyPlayed } from "@/features/music/components/recently-played";
import { SavedVideosPanel } from "@/features/music/components/saved-videos-panel";
import { WeatherPanel } from "@/features/weather/components/weather-panel";
import { hasWeatherKey } from "@/features/weather/server/weather";
import { getUser } from "@/lib/db/queries";

/** Home: the videos played last, the Weather, then the Favourites. */
const MusicPage = async () => {
  const [t, user] = await Promise.all([getTranslations(), getUser()]);
  const hasKey = user ? await hasWeatherKey(user.id) : false;
  return (
    <AppPage title={t("nav.home")}>
      <RecentlyPlayed />
      <WeatherPanel hasKey={hasKey} />
      <h2 className="mb-4 text-lg font-semibold">{t("music.savedVideosTitle")}</h2>
      <SavedVideosPanel />
    </AppPage>
  );
};

export default MusicPage;
