import { z } from "zod";

import type { weatherInput } from "@/features/weather/api/weather-input";
import { takeCall } from "@/features/weather/server/calls";
import type { ForecastDay, Sky, Weather, WeatherFailure } from "@/features/weather/types/weather";
import { env } from "@/lib/env";

const skySchema = z.object({ main: z.string(), icon: z.string() });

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
): Promise<{ ok: true; weather: Current } | Failure> => {
  const search = new URLSearchParams({
    lat: String(lat),
    lon: String(lon),
    // No lang: Home names the Sky in its own words, which follow a change of Language at once
    units: "metric",
    appid: key,
  });
  const res = await getJson(`https://api.openweathermap.org/data/2.5/weather?${search}`);
  if (res.status === 401) {
    // The owner's to fix (docs/adr/0031): the log says so, never with the key; the phone only
    // hears that there is no Weather, like any other failure
    console.error("OpenWeather refused the key", 401);
    return fail("unavailable");
  }
  const parsed = currentSchema.safeParse(res.body);
  if (!parsed.success) return fail("unavailable");
  const [sky] = parsed.data.weather;
  return {
    ok: true,
    weather: {
      place: parsed.data.name,
      temperature: Math.round(parsed.data.main.temp),
      condition: sky.main.toLowerCase(),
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

/** Whether the server has the Weather key; without it Home has no Weather (docs/adr/0031). */
export const weatherConfigured = () => Boolean(env.WEATHER_API_KEY);

/**
 * The user's Weather and Forecast at the coordinates: the Weather with the server's key, each read
 * only while the user's calls to that service today last. A Forecast that cannot be read is left out.
 */
export const getWeather = async (userId: string, coords: Coords): Promise<WeatherResult> => {
  const key = env.WEATHER_API_KEY;
  if (!key) return fail("unavailable");
  if (!(await takeCall(userId, "openweather"))) return fail("limit");
  const current = await fetchWeather(key, coords);
  if (!current.ok) return current;
  const forecast = (await takeCall(userId, "openmeteo")) ? await fetchForecast(coords) : null;
  return {
    ok: true,
    weather: { ...current.weather, readAt: new Date().toISOString(), forecast },
  };
};
