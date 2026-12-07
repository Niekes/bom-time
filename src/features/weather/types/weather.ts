/** A sky the Forecast can show; the current Weather may also name rarer ones (smoke, haze). */
export type Sky = "clear" | "clouds" | "fog" | "drizzle" | "rain" | "snow" | "thunderstorm";

/** One day of the Forecast: its date where the place is (YYYY-MM-DD), sky, highest and lowest °C. */
export type ForecastDay = { date: string; sky: Sky; high: number; low: number };

/** The Weather as Home shows it; condition is OpenWeather's group in lower case ("clear", "rain"). */
export type Weather = {
  place: string;
  temperature: number;
  condition: string;
  description: string;
  isDay: boolean;
  // When it was read, ISO 8601
  readAt: string;
  // Null when the Forecast could not be read with it
  forecast: ForecastDay[] | null;
};

/** The last Weather the phone read and where (rounded to about a kilometre), kept in its own storage. */
export type SavedReading = { weather: Weather; lat: number; lon: number };

/**
 * Why there is no Weather: no Weather Key saved, OpenWeather refused the key, a service did not
 * answer, or today's calls are used up.
 */
export type WeatherFailure = "noKey" | "badKey" | "unavailable" | "limit";
