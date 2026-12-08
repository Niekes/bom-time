"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import { useLocalStorageState, useNetwork } from "ahooks";
import { cn } from "cn";
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  type LucideIcon,
  type LucideProps,
  Moon,
  Sun,
} from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { createElement } from "react";

import { AppCard } from "@/components/app-card";
import { AppSkeleton } from "@/components/app-skeleton";
import { ROUTES } from "@/const/routes";
import { useWeather } from "@/features/weather/api/use-weather";
import type { ForecastDay, SavedReading, Sky, Weather } from "@/features/weather/types/weather";
import { READING_KEY } from "@/features/weather/utils/reading";

const SKY = {
  clear: Sun,
  clouds: Cloud,
  fog: CloudFog,
  drizzle: CloudDrizzle,
  rain: CloudRain,
  snow: CloudSnow,
  thunderstorm: CloudLightning,
} satisfies Record<Sky, LucideIcon>;

// The Sky's own colours, not the Theme's tokens: the same in light and dark, each dark enough
// for white text (WCAG AA); a clear night has its own
const BACKGROUND: Record<Sky, string> = {
  clear: "from-sky-700 to-blue-800",
  clouds: "from-slate-600 to-slate-800",
  fog: "from-zinc-600 to-stone-700",
  drizzle: "from-sky-700 to-slate-600",
  rain: "from-blue-800 to-slate-700",
  snow: "from-cyan-700 to-sky-900",
  thunderstorm: "from-slate-800 to-purple-950",
};

// Fog, mist, haze, dust and the rest of OpenWeather's atmosphere group are all fog
const skyOf = (condition: string): Sky =>
  Object.hasOwn(SKY, condition) ? (condition as Sky) : "fog";

const isNight = (sky: Sky, isDay: boolean) => sky === "clear" && !isDay;

// createElement, not a component picked into a variable: React Compiler refuses those as created during render
const SkyIcon = ({ sky, isDay = true, ...props }: { sky: Sky; isDay?: boolean } & LucideProps) =>
  isNight(sky, isDay) ? <Moon {...props} /> : createElement(SKY[sky], props);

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
    <ul
      aria-label={t("weather.forecast")}
      className="mt-5 grid grid-cols-5 gap-1 border-t border-white/20 pt-4 text-center"
    >
      {ahead.map((day) => (
        <li key={day.date} className="grid justify-items-center gap-1 text-sm">
          <span className="font-medium">
            {day.date === today
              ? t("weather.today")
              : // The date as it stands, in UTC, so no time zone moves it to another day
                format.dateTime(new Date(`${day.date}T12:00:00Z`), {
                  weekday: "short",
                  timeZone: "UTC",
                })}
          </span>
          <SkyIcon sky={day.sky} className="size-6" />
          <span className="sr-only">{t(`weather.skies.${day.sky}`)}</span>
          <span>{t("weather.range", { high: day.high, low: day.low })}</span>
        </li>
      ))}
    </ul>
  );
};

/** The Weather on its Sky's own gradient, its icon drifting unless the phone asks for less motion. */
const Reading = ({ weather }: { weather: Weather }) => {
  const t = useTranslations();
  const sky = skyOf(weather.condition);
  const night = isNight(sky, weather.isDay);
  return (
    <AppCard
      className={cn(
        "border-transparent! bg-linear-to-br text-white",
        night ? "from-indigo-950 to-slate-800" : BACKGROUND[sky],
      )}
    >
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-5xl font-light tracking-tight">
            {t("weather.temperature", { temperature: weather.temperature })}
          </p>
          <p className="mt-1 text-lg font-medium">{weather.place}</p>
          {/* Our own words, not OpenWeather's, so they follow the user's Language at once */}
          <p>{t(`weather.skies.${sky}`)}</p>
        </div>
        <SkyIcon
          sky={sky}
          isDay={weather.isDay}
          strokeWidth={1.5}
          className={cn(
            "size-20 shrink-0",
            sky === "clear" && !night
              ? "text-amber-300 motion-safe:animate-[spin_40s_linear_infinite]"
              : "motion-safe:animate-float",
          )}
        />
      </div>
      {weather.forecast && <Forecast days={weather.forecast} />}
    </AppCard>
  );
};

const Notice = ({ hasKey, weather }: { hasKey: boolean; weather: UseQueryResult<Weather> }) => {
  const t = useTranslations();
  if (!hasKey) {
    return (
      <p>
        {t("weather.noKey")} <ProfileLink>{t("weather.addKey")}</ProfileLink>
      </p>
    );
  }
  if (weather.isPending) return <AppSkeleton className="h-16 w-full" />;
  if (locationDenied(weather.error)) return <p>{t("weather.locationDenied")}</p>;
  if (weather.error?.message === "limit") return <p>{t("weather.limit")}</p>;
  return (
    <p>
      {t("weather.unavailable")}{" "}
      {weather.error?.message === "badKey" && <ProfileLink>{t("weather.checkKey")}</ProfileLink>}
    </p>
  );
};

const WeatherBody = ({ hasKey }: { hasKey: boolean }) => {
  const [saved, keep] = useLocalStorageState<SavedReading>(READING_KEY);
  const weather = useWeather(hasKey, saved, keep);
  if (hasKey && weather.isSuccess) return <Reading weather={weather.data} />;
  return (
    <AppCard>
      <Notice hasKey={hasKey} weather={weather} />
    </AppCard>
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
      <WeatherBody hasKey={hasKey} />
    </section>
  );
};
