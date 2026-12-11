import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockTakeCall } = vi.hoisted(() => ({
  mockTakeCall: vi.fn<(userId: string, service: string) => Promise<boolean>>(),
}));

vi.mock("@/features/weather/server/calls", () => ({ takeCall: mockTakeCall }));

const mockFetch = vi.fn<typeof fetch>();

// The server's environment is read when the module loads; its one Weather key (ADR 0031)
const load = async (key: string | undefined) => {
  vi.stubEnv("WEATHER_API_KEY", key);
  vi.resetModules();
  return import("./weather");
};
let weather: Awaited<ReturnType<typeof load>>;

const asked = (call = 0) => new URL(mockFetch.mock.calls[call]?.[0] as string);

const current = {
  name: "Hamburg",
  main: { temp: 7.6 },
  weather: [{ main: "Rain", description: "leichter Regen", icon: "10n" }],
};

const daily = {
  daily: {
    time: ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"],
    weather_code: [0, 3, 45, 61, 95],
    temperature_2m_max: [8.4, 7.5, 6, 5.2, 4],
    temperature_2m_min: [2.6, 1, 0.4, -1.5, -3],
  },
};

const at = { lat: 53.55, lon: 9.99 };

beforeEach(async () => {
  vi.stubGlobal("fetch", mockFetch);
  vi.spyOn(console, "error").mockImplementation(() => {});
  mockTakeCall.mockResolvedValue(true);
  weather = await load("the-key");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("fetchWeather", () => {
  it("asks OpenWeather for metric weather, without its words for the sky", async () => {
    mockFetch.mockResolvedValue(Response.json(current));

    expect(await weather.fetchWeather("abc", at)).toEqual({
      ok: true,
      weather: {
        place: "Hamburg",
        temperature: 8,
        condition: "rain",
        isDay: false,
      },
    });
    expect(asked().host).toBe("api.openweathermap.org");
    expect(Object.fromEntries(asked().searchParams)).toEqual({
      lat: "53.55",
      lon: "9.99",
      units: "metric",
      appid: "abc",
    });
  });

  it("says a refused key is unavailable, like an outage, and logs only the refusal, never the key", async () => {
    const answers = [
      new Response(null, { status: 401 }),
      new Response(null, { status: 503 }),
      new Response("<html>"),
      Response.json({ ...current, weather: [] }),
    ];
    for (const answer of answers) mockFetch.mockResolvedValueOnce(answer);
    mockFetch.mockRejectedValueOnce(new TypeError("fetch failed"));

    const reasons = [];
    for (let i = 0; i < 5; i++) reasons.push(await weather.fetchWeather("abc", at));
    expect(reasons.map((result) => !result.ok && result.reason)).toEqual(
      Array(5).fill("unavailable"),
    );
    // The owner's to fix (ADR 0031), so the server log says so; nothing to log for an outage
    expect(vi.mocked(console.error).mock.calls).toEqual([["OpenWeather refused the key", 401]]);
  });
});

describe("fetchForecast", () => {
  it("reads five days from Open-Meteo, on the place's own calendar", async () => {
    mockFetch.mockResolvedValue(Response.json(daily));

    expect(await weather.fetchForecast(at)).toEqual([
      { date: "2026-12-07", sky: "clear", high: 8, low: 3 },
      { date: "2026-12-08", sky: "clouds", high: 8, low: 1 },
      { date: "2026-12-09", sky: "fog", high: 6, low: 0 },
      { date: "2026-12-10", sky: "rain", high: 5, low: -1 },
      { date: "2026-12-11", sky: "thunderstorm", high: 4, low: -3 },
    ]);
    expect(asked().host).toBe("api.open-meteo.com");
    expect(Object.fromEntries(asked().searchParams)).toMatchObject({
      latitude: "53.55",
      longitude: "9.99",
      timezone: "auto",
      forecast_days: "5",
    });
  });

  it("names drizzle and snow, leaves out a day it lacks values for, and gives up on an answer it cannot read", async () => {
    mockFetch.mockResolvedValueOnce(
      Response.json({
        daily: { ...daily.daily, time: ["a", "b"], weather_code: [53, 73] },
      }),
    );
    expect((await weather.fetchForecast(at))?.map((day) => day.sky)).toEqual(["drizzle", "snow"]);

    mockFetch.mockResolvedValueOnce(
      Response.json({ daily: { ...daily.daily, temperature_2m_min: [1, 2, 3] } }),
    );
    expect(await weather.fetchForecast(at)).toHaveLength(3);

    mockFetch.mockResolvedValueOnce(Response.json({ daily: { time: ["a"] } }));
    expect(await weather.fetchForecast(at)).toBeNull();
  });
});

describe("getWeather", () => {
  it("asks no one while the environment has no key", async () => {
    for (const key of [undefined, ""]) {
      weather = await load(key);

      expect(await weather.getWeather("u1", at)).toEqual({ ok: false, reason: "unavailable" });
    }
    expect(mockTakeCall).not.toHaveBeenCalled();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("reads the Weather with the environment's key, then the Forecast, counting a call to each", async () => {
    mockFetch.mockResolvedValueOnce(Response.json(current));
    mockFetch.mockResolvedValueOnce(Response.json(daily));

    const result = await weather.getWeather("u1", at);

    expect(result.ok && result.weather.forecast).toHaveLength(5);
    expect(result.ok && Date.parse(result.weather.readAt)).toBeGreaterThan(0);
    expect(asked().searchParams.get("appid")).toBe("the-key");
    expect(mockTakeCall.mock.calls).toEqual([
      ["u1", "openweather"],
      ["u1", "openmeteo"],
    ]);
  });

  it("asks no one once today's calls to OpenWeather are used up", async () => {
    mockTakeCall.mockResolvedValueOnce(false);

    expect(await weather.getWeather("u1", at)).toEqual({ ok: false, reason: "limit" });
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("leaves the Forecast out once Open-Meteo's calls are used up, and spends none on a failed Weather", async () => {
    mockFetch.mockResolvedValueOnce(Response.json(current));
    mockTakeCall.mockResolvedValueOnce(true).mockResolvedValueOnce(false);

    const result = await weather.getWeather("u1", at);
    expect(result.ok && result.weather.forecast).toBeNull();
    expect(mockFetch).toHaveBeenCalledTimes(1);

    mockFetch.mockResolvedValueOnce(new Response(null, { status: 401 }));
    expect(await weather.getWeather("u1", at)).toEqual({ ok: false, reason: "unavailable" });
    expect(mockTakeCall).toHaveBeenCalledTimes(3);
  });
});

describe("weatherConfigured", () => {
  it("needs the key in the environment", async () => {
    expect(weather.weatherConfigured()).toBe(true);

    for (const key of [undefined, ""]) {
      weather = await load(key);
      expect(weather.weatherConfigured()).toBe(false);
    }
  });
});
