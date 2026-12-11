import { getTranslations } from "next-intl/server";

import { AppPage } from "@/components/app-page";
import { PhotoPanel } from "@/features/photo/components/photo-panel";
import { getPhotoOfTheDay, photoConfigured } from "@/features/photo/server/photo";
import { WeatherPanel } from "@/features/weather/components/weather-panel";
import { weatherConfigured } from "@/features/weather/server/weather";

/** Home: the Weather, then the Photo of the Day; the Favourites and history live in the Library. */
const MusicPage = async () => {
  const t = await getTranslations();
  return (
    <AppPage title={t("nav.home")}>
      {weatherConfigured() && <WeatherPanel />}
      {/* Not awaited: the page shows at once, the photo streams in when Immich answers */}
      {photoConfigured() && <PhotoPanel photo={getPhotoOfTheDay()} />}
    </AppPage>
  );
};

export default MusicPage;
