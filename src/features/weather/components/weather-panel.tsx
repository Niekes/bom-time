"use client";

import { useNetwork } from "ahooks";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { AppCard } from "@/components/app-card";
import { AppSkeleton } from "@/components/app-skeleton";
import { ROUTES } from "@/const/routes";
import { useWeather } from "@/features/weather/api/use-weather";
import type { Weather } from "@/features/weather/types/weather";

const SKY: Record<string, string> = {
  clear: "☀️",
  clouds: "☁️",
  drizzle: "🌦️",
  rain: "🌧️",
  thunderstorm: "⛈️",
  snow: "❄️",
};

// Mist, fog, haze, dust and the rest of OpenWeather's atmosphere group share one picture
const sky = ({ condition, isDay }: Weather) =>
  condition === "clear" && !isDay ? "🌙" : (SKY[condition] ?? "🌫️");

// GeolocationPositionError's PERMISSION_DENIED; jsdom has no such class to check against
const locationDenied = (error: unknown) =>
  typeof error === "object" && error !== null && "code" in error && error.code === 1;

const ProfileLink = ({ children }: { children: string }) => (
  <Link href={ROUTES.profile} className="text-primary underline underline-offset-4">
    {children}
  </Link>
);

const WeatherBody = ({ hasKey }: { hasKey: boolean }) => {
  const t = useTranslations();
  const weather = useWeather(hasKey);
  if (!hasKey) {
    return (
      <p>
        {t("weather.noKey")} <ProfileLink>{t("weather.addKey")}</ProfileLink>
      </p>
    );
  }
  if (weather.isPending) return <AppSkeleton className="h-16 w-full" />;
  if (weather.isError) {
    if (locationDenied(weather.error)) return <p>{t("weather.locationDenied")}</p>;
    return (
      <p>
        {t("weather.unavailable")}{" "}
        {weather.error.message === "badKey" && <ProfileLink>{t("weather.checkKey")}</ProfileLink>}
      </p>
    );
  }
  const { data } = weather;
  return (
    <div className="flex items-center gap-4">
      <span aria-hidden className="text-5xl leading-none">
        {sky(data)}
      </span>
      <div>
        <p className="text-3xl font-semibold">
          {t("weather.temperature", { temperature: data.temperature })}
        </p>
        <p>{data.place}</p>
        <p className="text-sm text-muted-foreground">{data.description}</p>
      </div>
    </div>
  );
};

/** Home's Weather where the phone is now; a pointer to Profile without a Weather Key, nothing Offline. */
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
