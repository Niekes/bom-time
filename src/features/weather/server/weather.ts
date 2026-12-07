import { eq } from "drizzle-orm";
import { z } from "zod";

import type { weatherInput } from "@/features/weather/api/weather-input";
import type { Weather, WeatherFailure } from "@/features/weather/types/weather";
import { db } from "@/lib/db/drizzle";
import { users } from "@/lib/db/schema";

const skySchema = z.object({ main: z.string(), description: z.string(), icon: z.string() });

const answerSchema = z.object({
  name: z.string(),
  main: z.object({ temp: z.number() }),
  weather: z.tuple([skySchema]).rest(skySchema),
});

type Coords = z.infer<typeof weatherInput>;
type WeatherResult = { ok: true; weather: Weather } | { ok: false; reason: WeatherFailure };

/** The current Weather at the coordinates, from OpenWeather with the given key, cached for 10 minutes. */
export const fetchWeather = async (
  key: string,
  { lat, lon }: Coords,
  locale: string,
): Promise<WeatherResult> => {
  const search = new URLSearchParams({
    lat: String(lat),
    lon: String(lon),
    units: "metric",
    lang: locale === "pt-BR" ? "pt_br" : "de",
    appid: key,
  });
  const res = await fetch(`https://api.openweathermap.org/data/2.5/weather?${search}`, {
    next: { revalidate: 600 },
    signal: AbortSignal.timeout(5000),
  }).catch(() => null);
  if (res?.status === 401) return { ok: false, reason: "badKey" };
  const parsed = answerSchema.safeParse(res?.ok ? await res.json().catch(() => null) : null);
  if (!parsed.success) return { ok: false, reason: "unavailable" };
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

const savedKey = async (userId: string) => {
  const [row] = await db
    .select({ key: users.openweatherApiKey })
    .from(users)
    .where(eq(users.id, userId));
  return row?.key ?? null;
};

/** Whether the user has a Weather Key saved; the key itself never leaves the server. */
export const hasWeatherKey = async (userId: string) => (await savedKey(userId)) !== null;

/** The user's current Weather at the coordinates, fetched with their own Weather Key. */
export const getWeather = async (
  userId: string,
  coords: Coords,
  locale: string,
): Promise<WeatherResult> => {
  const key = await savedKey(userId);
  return key ? fetchWeather(key, coords, locale) : { ok: false, reason: "noKey" };
};

/**
 * Saves the user's Weather Key once OpenWeather accepts it (any place will do for the check), or
 * removes it with null; a refused or unchecked key is never stored.
 */
export const saveWeatherKey = async (
  userId: string,
  key: string | null,
  locale: string,
): Promise<{ ok: true } | { ok: false; reason: WeatherFailure }> => {
  if (key) {
    const check = await fetchWeather(key, { lat: 0, lon: 0 }, locale);
    if (!check.ok) return check;
  }
  await db.update(users).set({ openweatherApiKey: key }).where(eq(users.id, userId));
  return { ok: true };
};
