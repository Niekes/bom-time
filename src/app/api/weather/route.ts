import { NextResponse } from "next/server";

import { FAILURE_STATUS, weatherInput } from "@/features/weather/api/weather-input";
import { getWeather } from "@/features/weather/server/weather";
import { parseInput, withUser } from "@/lib/auth/middleware";

// Coordinates are only passed on, never stored or logged (docs/adr/0020)
export const GET = withUser(async (request: Request, _ctx, user) => {
  const params = new URL(request.url).searchParams;
  const input = parseInput({ lat: params.get("lat"), lon: params.get("lon") }, weatherInput);
  if (!input.ok) return input.response;
  const result = await getWeather(user.id, input.data, user.locale);
  if (!result.ok) {
    return NextResponse.json({ error: result.reason }, { status: FAILURE_STATUS[result.reason] });
  }
  return NextResponse.json(result.weather);
});
