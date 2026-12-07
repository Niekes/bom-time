import { eq } from "drizzle-orm";
import { z } from "zod";

import type { weatherInput } from "@/features/weather/api/weather-input";
import { takeCall } from "@/features/weather/server/calls";
import type { ForecastDay, Sky, Weather, WeatherFailure } from "@/features/weather/types/weather";
import { db } from "@/lib/db/drizzle";
import { users } from "@/lib/db/schema";

const skySchema = z.object({ main: z.string(), description: z.string(), icon: z.string() });

const currentSchema = z.object({
  name: z.string(),
  main: z.object({ temp: z.number() }),
  weather: z.tuple([skySchema]).rest(skySchema),
});

const forecastSchema = z.object({
  daily: z.object({
    time: z.array(z.string()),
    weather_code: z.array(z.number()),
    temperature_2m_max: z.array(z.number()),
    temperature_2m_min: z.array(z.number()),
  }),
});

type Coords = z.infer<typeof weatherInput>;
type Current = Omit<Weather, "readAt" | "forecast">;
type Failure = { ok: false; reason: WeatherFailure };
type WeatherResult = { ok: true; weather: Weather } | Failure;

const fail = (reason: WeatherFailure): Failure => ({ ok: false, reason });

// The one fetch to a weather service: both hosts are fixed literals, only the query varies
const getJson = async (url: string) => {
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(5000) }).catch(
    () => null,
  );
  const body: unknown = res?.ok ? await res.json().catch(() => null) : null;
  return { status: res?.status, body };
};

/** The current conditions at the coordinates, from OpenWeather with the given key. */
export const fetchWeather = async (
  key: string,
  { lat, lon }: Coords,
  locale: string,
): Promise<{ ok: true; weather: Current } | Failure> => {
  const search = new URLSearchParams({
    lat: String(lat),
    lon: String(lon),
    units: "metric",
    lang: locale === "pt-BR" ? "pt_br" : "de",
    appid: key,
  });
  const res = await getJson(`https://api.openweathermap.org/data/2.5/weather?${search}`);
  if (res.status === 401) return fail("badKey");
  const parsed = currentSchema.safeParse(res.body);
  if (!parsed.success) return fail("unavailable");
  const [sky] = parsed.data.weather;
  return {
    ok: true,
    weather: {
      place: parsed.data.name,
      temperature: Math.round(parsed.data.main.temp),
      condition: sky.main.toLowerCase(),
      description: sky.description,
      // OpenWeather's icon ends in d by day and n by night
      isDay: sky.icon.endsWith("d"),
    },
  };
};

// WMO weather codes, as Open-Meteo reports them, grouped into the skies the card draws
const skyOf = (code: number): Sky => {
  if (code <= 1) return "clear";
  if (code <= 3) return "clouds";
  if (code <= 48) return "fog";
  if (code <= 57) return "drizzle";
  if (code <= 67 || (code >= 80 && code <= 82)) return "rain";
  if (code <= 86) return "snow";
  return "thunderstorm";
};

/** Today and the next four days at the coordinates, from Open-Meteo; null when it does not answer. */
export const fetchForecast = async ({ lat, lon }: Coords): Promise<ForecastDay[] | null> => {
  const search = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    daily: "weather_code,temperature_2m_max,temperature_2m_min",
    // The days follow the calendar where the place is
    timezone: "auto",
    forecast_days: "5",
  });
  const parsed = forecastSchema.safeParse(
    (await getJson(`https://api.open-meteo.com/v1/forecast?${search}`)).body,
  );
  if (!parsed.success) return null;
  const {
    time,
    weather_code,
    temperature_2m_max: highs,
    temperature_2m_min: lows,
  } = parsed.data.daily;
  // A day the answer gives no sky or temperature for is left out rather than shown as 0°
  return time
    .map((date, day) => [date, weather_code[day], highs[day], lows[day]] as const)
    .filter((row): row is readonly [string, number, number, number] =>
      row.every((value) => value !== undefined),
    )
    .map(([date, code, high, low]) => ({
      date,
      sky: skyOf(code),
      high: Math.round(high),
      low: Math.round(low),
    }));
};

const savedKey = async (userId: string) => {
  const [row] = await db
    .select({ key: users.openweatherApiKey })
    .from(users)
    .where(eq(users.id, userId));
  return row?.key ?? null;
};

/** Whether the user has a Weather Key saved; the key itself never leaves the server. */
export const hasWeatherKey = async (userId: string) => (await savedKey(userId)) !== null;

/**
 * The user's Weather and Forecast at the coordinates: the Weather with their own key, each read
 * only while today's calls to that service last. A Forecast that cannot be read is left out.
 */
export const getWeather = async (
  userId: string,
  coords: Coords,
  locale: string,
): Promise<WeatherResult> => {
  const key = await savedKey(userId);
  if (!key) return fail("noKey");
  if (!(await takeCall(userId, "openweather"))) return fail("limit");
  const current = await fetchWeather(key, coords, locale);
  if (!current.ok) return current;
  const forecast = (await takeCall(userId, "openmeteo")) ? await fetchForecast(coords) : null;
  return {
    ok: true,
    weather: { ...current.weather, readAt: new Date().toISOString(), forecast },
  };
};

/**
 * Saves the user's Weather Key once OpenWeather accepts it (any place will do for the check, and
 * it counts as one of today's calls), or removes it with null; a refused key is never stored.
 */
export const saveWeatherKey = async (
  userId: string,
  key: string | null,
  locale: string,
): Promise<{ ok: true } | Failure> => {
  if (key) {
    if (!(await takeCall(userId, "openweather"))) return fail("limit");
    const check = await fetchWeather(key, { lat: 0, lon: 0 }, locale);
    if (!check.ok) return check;
  }
  await db.update(users).set({ openweatherApiKey: key }).where(eq(users.id, userId));
  return { ok: true };
};
