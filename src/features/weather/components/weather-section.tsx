"use client";

import { useLocalStorageState } from "ahooks";
import { useFormatter, useTranslations } from "next-intl";

import { AppList, AppListItem } from "@/components/app-list";
import { AppSection } from "@/components/app-section";
import type { SavedReading } from "@/features/weather/types/weather";
import { READING_KEY } from "@/features/weather/utils/reading";

/**
 * The Weather on Profile: when the phone last read it, on its own clock. Nothing at all before a
 * first reading (docs/adr/0031).
 */
export const WeatherSection = () => {
  const t = useTranslations();
  const format = useFormatter();
  // Read after mounting, so the server's render and the first one here agree
  const [saved] = useLocalStorageState<SavedReading | undefined>(READING_KEY, {
    getInitialValueInEffect: true,
  });
  if (!saved) return null;
  return (
    <AppSection title={t("weather.title")}>
      <AppList>
        <AppListItem
          title={t("weather.lastRead")}
          after={format.dateTime(new Date(saved.weather.readAt), {
            day: "2-digit",
            month: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            // The phone's zone: next-intl hands the client the server's (UTC in Docker)
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          })}
        />
      </AppList>
    </AppSection>
  );
};
