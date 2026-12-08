"use client";

import { useLocalStorageState, useNetwork } from "ahooks";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import { AppCard } from "@/components/app-card";
import { AppSkeleton } from "@/components/app-skeleton";
import { ROUTES } from "@/const/routes";
import { useWeather } from "@/features/weather/api/use-weather";
import type { ForecastDay, SavedReading, Sky, Weather } from "@/features/weather/types/weather";
import { READING_KEY } from "@/features/weather/utils/reading";

const SKY: Record<Exclude<Sky, "fog">, string> = {
  clear: "☀️",
  clouds: "☁️",
  drizzle: "🌦️",
  rain: "🌧️",
  thunderstorm: "⛈️",
  snow: "❄️",
};

// Fog, mist, haze, dust and the rest of OpenWeather's atmosphere group are all fog
const skyOf = (condition: string): Sky =>
  Object.hasOwn(SKY, condition) ? (condition as Sky) : "fog";

const picture = (sky: Sky, isDay = true) =>
  sky === "clear" && !isDay ? "🌙" : sky === "fog" ? "🌫️" : SKY[sky];

// GeolocationPositionError's PERMISSION_DENIED; jsdom has no such class to check against
const locationDenied = (error: unknown) =>
  typeof error === "object" && error !== null && "code" in error && error.code === 1;

const ProfileLink = ({ children }: { children: string }) => (
  <Link href={ROUTES.profile} className="text-primary underline underline-offset-4">
    {children}
  </Link>
);

// The phone's own date, YYYY-MM-DD, to compare with the Forecast's days
const todayHere = () => new Intl.DateTimeFormat("en-CA").format(new Date());

/**
 * Today and the next days: weekday, sky and the day's highest and lowest temperature. A saved
 * reading can be from an earlier day, so days already past are left out.
 */
const Forecast = ({ days }: { days: ForecastDay[] }) => {
  const t = useTranslations();
  const format = useFormatter();
  const today = todayHere();
  const ahead = days.filter((day) => day.date >= today);
  if (ahead.length === 0) return null;
  return (
    <ul aria-label={t("weather.forecast")} className="mt-4 grid grid-cols-5 gap-1 text-center">
      {ahead.map((day) => (
        <li key={day.date} className="grid gap-1 text-sm">
          <span className="font-medium">
            {day.date === today
              ? t("weather.today")
              : // The date as it stands, in UTC, so no time zone moves it to another day
                format.dateTime(new Date(`${day.date}T12:00:00Z`), {
                  weekday: "short",
                  timeZone: "UTC",
                })}
          </span>
          <span aria-hidden className="text-2xl">
            {picture(day.sky)}
          </span>
          <span className="sr-only">{t(`weather.skies.${day.sky}`)}</span>
          <span className="text-muted-foreground">
            {t("weather.range", { high: day.high, low: day.low })}
          </span>
        </li>
      ))}
    </ul>
  );
};

const Reading = ({ weather }: { weather: Weather }) => {
  const t = useTranslations();
  const format = useFormatter();
  const sky = skyOf(weather.condition);
  return (
    <>
      <div className="flex items-center gap-4">
        <span aria-hidden className="text-5xl leading-none">
          {picture(sky, weather.isDay)}
        </span>
        <div>
          <p className="text-3xl font-semibold">
            {t("weather.temperature", { temperature: weather.temperature })}
          </p>
          <p>{weather.place}</p>
          {/* Our own words, not OpenWeather's, so they follow the user's Language at once */}
          <p className="text-sm text-muted-foreground">{t(`weather.skies.${sky}`)}</p>
        </div>
      </div>
      {weather.forecast && <Forecast days={weather.forecast} />}
      <p className="mt-3 text-xs text-muted-foreground">
        {t("weather.readAt", {
          // The phone's own clock, as on Profile's Build
          time: format.dateTime(new Date(weather.readAt), {
            timeStyle: "short",
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          }),
        })}
      </p>
    </>
  );
};

const WeatherBody = ({ hasKey }: { hasKey: boolean }) => {
  const t = useTranslations();
  const [saved, keep] = useLocalStorageState<SavedReading>(READING_KEY);
  const weather = useWeather(hasKey, saved, keep);
  if (!hasKey) {
    return (
      <p>
        {t("weather.noKey")} <ProfileLink>{t("weather.addKey")}</ProfileLink>
      </p>
    );
  }
  if (weather.isPending) return <AppSkeleton className="h-16 w-full" />;
  if (weather.isSuccess) return <Reading weather={weather.data} />;
  if (locationDenied(weather.error)) return <p>{t("weather.locationDenied")}</p>;
  if (weather.error.message === "limit") return <p>{t("weather.limit")}</p>;
  return (
    <p>
      {t("weather.unavailable")}{" "}
      {weather.error.message === "badKey" && <ProfileLink>{t("weather.checkKey")}</ProfileLink>}
    </p>
  );
};

/** Home's Weather and Forecast; a pointer to Profile without a Weather Key, nothing Offline. */
export const WeatherPanel = ({ hasKey }: { hasKey: boolean }) => {
  const t = useTranslations();
  const { online } = useNetwork();
  if (online === false) return null;
  return (
    <section aria-labelledby="weather" className="mb-8 grid gap-3">
      <h2 id="weather" className="text-lg font-semibold">
        {t("weather.title")}
      </h2>
      <AppCard>
        <WeatherBody hasKey={hasKey} />
      </AppCard>
    </section>
  );
};
