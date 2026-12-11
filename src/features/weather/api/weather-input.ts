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

/** The HTTP status each failure answers with; the body's error names the failure. */
export const FAILURE_STATUS: Record<WeatherFailure, number> = {
  unavailable: 502,
  limit: 429,
};
