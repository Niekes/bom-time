import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = await vi.hoisted(async () => (await import("@/lib/db/test-db")).createDbMock());
const { mockTakeCall } = vi.hoisted(() => ({
  mockTakeCall: vi.fn<(userId: string, service: string) => Promise<boolean>>(),
}));

vi.mock("@/lib/db/drizzle", () => ({ db: mocks.chain }));
vi.mock("@/features/weather/server/calls", () => ({ takeCall: mockTakeCall }));

const mockFetch = vi.fn<typeof fetch>();

const { fetchForecast, fetchWeather, getWeather, hasWeatherKey, saveWeatherKey } =
  await import("./weather");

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

beforeEach(() => {
  vi.stubGlobal("fetch", mockFetch);
  mocks.reset();
  mockTakeCall.mockResolvedValue(true);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("fetchWeather", () => {
  it("asks OpenWeather for metric weather in the user's Language", async () => {
    mockFetch.mockResolvedValue(Response.json(current));

    expect(await fetchWeather("abc", at, "pt-BR")).toEqual({
      ok: true,
      weather: {
        place: "Hamburg",
        temperature: 8,
        condition: "rain",
        description: "leichter Regen",
        isDay: false,
      },
    });
    expect(asked().host).toBe("api.openweathermap.org");
    expect(Object.fromEntries(asked().searchParams)).toEqual({
      lat: "53.55",
      lon: "9.99",
      units: "metric",
      lang: "pt_br",
      appid: "abc",
    });
  });

  it("tells a rejected key apart from an outage", async () => {
    const answers = [
      new Response(null, { status: 401 }),
      new Response(null, { status: 503 }),
      new Response("<html>"),
      Response.json({ ...current, weather: [] }),
    ];
    for (const answer of answers) mockFetch.mockResolvedValueOnce(answer);
    mockFetch.mockRejectedValueOnce(new TypeError("fetch failed"));

    const reasons = [];
    for (let i = 0; i < 5; i++) reasons.push(await fetchWeather("abc", at, "de"));
    expect(reasons.map((result) => !result.ok && result.reason)).toEqual([
      "badKey",
      "unavailable",
      "unavailable",
      "unavailable",
      "unavailable",
    ]);
  });
});

describe("fetchForecast", () => {
  it("reads five days from Open-Meteo, on the place's own calendar", async () => {
    mockFetch.mockResolvedValue(Response.json(daily));

    expect(await fetchForecast(at)).toEqual([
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
    expect((await fetchForecast(at))?.map((day) => day.sky)).toEqual(["drizzle", "snow"]);

    mockFetch.mockResolvedValueOnce(
      Response.json({ daily: { ...daily.daily, temperature_2m_min: [1, 2, 3] } }),
    );
    expect(await fetchForecast(at)).toHaveLength(3);

    mockFetch.mockResolvedValueOnce(Response.json({ daily: { time: ["a"] } }));
    expect(await fetchForecast(at)).toBeNull();
  });
});

describe("getWeather", () => {
  it("asks no one while the user has no key", async () => {
    mocks.results.push([{ key: null }]);

    expect(await getWeather("u1", at, "de")).toEqual({ ok: false, reason: "noKey" });
    expect(mockTakeCall).not.toHaveBeenCalled();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("reads the Weather with the user's key, then the Forecast, counting a call to each", async () => {
    mocks.results.push([{ key: "mine" }]);
    mockFetch.mockResolvedValueOnce(Response.json(current));
    mockFetch.mockResolvedValueOnce(Response.json(daily));

    const result = await getWeather("u1", at, "de");

    expect(result.ok && result.weather.forecast).toHaveLength(5);
    expect(result.ok && Date.parse(result.weather.readAt)).toBeGreaterThan(0);
    expect(asked().searchParams.get("appid")).toBe("mine");
    expect(mockTakeCall.mock.calls).toEqual([
      ["u1", "openweather"],
      ["u1", "openmeteo"],
    ]);
  });

  it("asks no one once today's calls to OpenWeather are used up", async () => {
    mocks.results.push([{ key: "mine" }]);
    mockTakeCall.mockResolvedValueOnce(false);

    expect(await getWeather("u1", at, "de")).toEqual({ ok: false, reason: "limit" });
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("leaves the Forecast out once Open-Meteo's calls are used up, and spends none on a failed Weather", async () => {
    mocks.results.push([{ key: "mine" }], [{ key: "mine" }]);
    mockFetch.mockResolvedValueOnce(Response.json(current));
    mockTakeCall.mockResolvedValueOnce(true).mockResolvedValueOnce(false);

    const result = await getWeather("u1", at, "de");
    expect(result.ok && result.weather.forecast).toBeNull();
    expect(mockFetch).toHaveBeenCalledTimes(1);

    mockFetch.mockResolvedValueOnce(new Response(null, { status: 401 }));
    expect(await getWeather("u1", at, "de")).toEqual({ ok: false, reason: "badKey" });
    expect(mockTakeCall).toHaveBeenCalledTimes(3);
  });
});

describe("the user's Weather Key", () => {
  it("says whether a key is saved without handing it out", async () => {
    mocks.results.push([{ key: "mine" }], []);

    expect(await hasWeatherKey("u1")).toBe(true);
    expect(await hasWeatherKey("u1")).toBe(false);
  });

  it("saves a key only once OpenWeather accepts it, and removes it without asking", async () => {
    const sets = () =>
      mocks.calls.filter((call) => call.method === "set").map((call) => call.args[0]);
    mockFetch.mockResolvedValueOnce(new Response(null, { status: 401 }));
    expect(await saveWeatherKey("u1", "bad", "de")).toEqual({ ok: false, reason: "badKey" });
    expect(sets()).toEqual([]);

    mockFetch.mockResolvedValueOnce(Response.json(current));
    expect(await saveWeatherKey("u1", "mine", "de")).toEqual({ ok: true });
    expect(asked(1).searchParams.get("appid")).toBe("mine");

    expect(await saveWeatherKey("u1", null, "de")).toEqual({ ok: true });
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(sets()).toEqual([{ openweatherApiKey: "mine" }, { openweatherApiKey: null }]);
  });

  it("checks no key once today's calls are used up", async () => {
    mockTakeCall.mockResolvedValueOnce(false);

    expect(await saveWeatherKey("u1", "mine", "de")).toEqual({ ok: false, reason: "limit" });
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
