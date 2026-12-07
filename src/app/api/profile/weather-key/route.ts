import { NextResponse } from "next/server";

import { FAILURE_STATUS, weatherKeyInput } from "@/features/weather/api/weather-input";
import { saveWeatherKey } from "@/features/weather/server/weather";
import { parseBody, withUser } from "@/lib/auth/middleware";

// The answer never holds the key, only whether one is saved now
export const PUT = withUser(async (request: Request, _ctx, user) => {
  const body = await parseBody(request, weatherKeyInput);
  if (!body.ok) return body.response;
  const result = await saveWeatherKey(user.id, body.data.key, user.locale);
  if (!result.ok) {
    return NextResponse.json({ error: result.reason }, { status: FAILURE_STATUS[result.reason] });
  }
  return NextResponse.json({ saved: body.data.key !== null });
});
