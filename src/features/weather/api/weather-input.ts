import { z } from "zod";

import type { WeatherFailure } from "@/features/weather/types/weather";

// Two decimals is about a kilometre: close enough for Weather, and no finer than it needs
const coordinate = (limit: number) =>
  z
    .string()
    .min(1)
    .pipe(z.coerce.number<string>().min(-limit).max(limit))
    .transform((value) => Math.round(value * 100) / 100);

/** Where the phone is, as the Weather route reads it from the query string. */
export const weatherInput = z.object({ lat: coordinate(90), lon: coordinate(180) });

/** A Weather Key to save (OpenWeather's keys are 32 hex digits), or null to remove it. */
export const weatherKeyInput = z.object({
  key: z
    .string()
    .trim()
    .regex(/^[0-9a-f]{32}$/i)
    .nullable(),
});

/** The HTTP status each failure answers with; the body's error names the failure. */
export const FAILURE_STATUS: Record<WeatherFailure, number> = {
  noKey: 409,
  badKey: 422,
  unavailable: 502,
  limit: 429,
};
