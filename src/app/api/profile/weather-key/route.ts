import { NextResponse } from "next/server";

import { FAILURE_STATUS, weatherKeyInput } from "@/features/weather/api/weather-input";
import { fetchWeather, setWeatherKey } from "@/features/weather/server/weather";
import { parseBody, withUser } from "@/lib/auth/middleware";

// Saves a Weather Key only once OpenWeather accepts it; the answer never holds the key
export const PUT = withUser(async (request: Request, _ctx, user) => {
  const body = await parseBody(request, weatherKeyInput);
  if (!body.ok) return body.response;
  const { key } = body.data;
  if (key) {
    const check = await fetchWeather(key, { lat: 0, lon: 0 }, user.locale);
    if (!check.ok) {
      return NextResponse.json({ error: check.reason }, { status: FAILURE_STATUS[check.reason] });
    }
  }
  await setWeatherKey(user.id, key);
  return NextResponse.json({ saved: key !== null });
});
