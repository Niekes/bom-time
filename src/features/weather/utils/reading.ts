import type { SavedReading } from "@/features/weather/types/weather";

/** Where the phone keeps its last Weather (docs/adr/0021); cleared on sign-out. */
export const READING_KEY = "bom-time:weather";

const TEN_MINUTES = 10 * 60 * 1000;
const SIX_HOURS = 6 * 60 * 60 * 1000;

const age = ({ weather }: SavedReading, now: number) => now - Date.parse(weather.readAt);

/** Whether a reading is young enough to show without reading a new one. */
export const isFresh = (reading: SavedReading, now = Date.now()) => age(reading, now) < TEN_MINUTES;

/** Whether a reading is young enough to show when no new one can be read. */
export const isWorthShowing = (reading: SavedReading, now = Date.now()) =>
  age(reading, now) < SIX_HOURS;
