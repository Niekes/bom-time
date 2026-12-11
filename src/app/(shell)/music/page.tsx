import { getTranslations } from "next-intl/server";

import { AppPage } from "@/components/app-page";
import { PhotoPanel } from "@/features/photo/components/photo-panel";
import { getPhotoOfTheDay, photoConfigured } from "@/features/photo/server/photo";
import { WeatherPanel } from "@/features/weather/components/weather-panel";
import { hasWeatherKey } from "@/features/weather/server/weather";
import { getUser } from "@/lib/db/queries";

/** Home: the Weather, then the Photo of the Day; the Favourites and history live in the Library. */
const MusicPage = async () => {
  const [t, user] = await Promise.all([getTranslations(), getUser()]);
  const hasKey = user ? await hasWeatherKey(user.id) : false;
  return (
    <AppPage title={t("nav.home")}>
      <WeatherPanel hasKey={hasKey} />
      {/* Not awaited: the page shows at once, the photo streams in when Immich answers */}
      {photoConfigured() && <PhotoPanel photo={getPhotoOfTheDay()} />}
    </AppPage>
  );
};

export default MusicPage;
