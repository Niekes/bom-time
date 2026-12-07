import type { SavedReading } from "@/features/weather/types/weather";

/** Where the phone keeps its last Weather (docs/adr/0021); cleared on sign-out. */
export const READING_KEY = "bom-time:weather";

const SIX_HOURS = 6 * 60 * 60 * 1000;

/** Whether a reading is young enough to show without reading a new one. */
export const isFresh = ({ weather }: SavedReading, now = Date.now()) =>
  now - Date.parse(weather.readAt) < SIX_HOURS;

/** Great-circle distance in km (haversine): how far the phone moved since a reading. */
export const distanceKm = (
  from: { lat: number; lon: number },
  to: { lat: number; lon: number },
) => {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((to.lat - from.lat) * rad) / 2) ** 2 +
    Math.cos(from.lat * rad) *
      Math.cos(to.lat * rad) *
      Math.sin(((to.lon - from.lon) * rad) / 2) ** 2;
  return 12_742 * Math.asin(Math.sqrt(h));
};
