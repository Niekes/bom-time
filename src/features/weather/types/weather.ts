/** The Weather as Home shows it; condition is OpenWeather's group in lower case ("clear", "rain"). */
export type Weather = {
  place: string;
  temperature: number;
  condition: string;
  description: string;
  isDay: boolean;
};

/** Why there is no Weather: no Weather Key saved, OpenWeather refused the key, or it did not answer. */
export type WeatherFailure = "noKey" | "badKey" | "unavailable";
