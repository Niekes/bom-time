import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = await vi.hoisted(async () => (await import("@/lib/db/test-db")).createDbMock());

vi.mock("@/lib/db/drizzle", () => ({ db: mocks.chain }));

const mockFetch = vi.fn<typeof fetch>();

const { fetchWeather, getWeather, hasWeatherKey, saveWeatherKey } = await import("./weather");

const asked = () => new URL(mockFetch.mock.calls[0]?.[0] as string);

const answer = {
  name: "Hamburg",
  main: { temp: 7.6 },
  weather: [{ main: "Rain", description: "leichter Regen", icon: "10n" }],
};

beforeEach(() => {
  vi.stubGlobal("fetch", mockFetch);
  mocks.reset();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("fetchWeather", () => {
  it("asks OpenWeather for metric weather in the user's Language and keeps what the card shows", async () => {
    mockFetch.mockResolvedValue(Response.json(answer));

    const result = await fetchWeather("abc", { lat: 53.55, lon: 9.99 }, "pt-BR");

    expect(result).toEqual({
      ok: true,
      weather: {
        place: "Hamburg",
        temperature: 8,
        condition: "rain",
        description: "leichter Regen",
        isDay: false,
      },
    });
    expect(Object.fromEntries(asked().searchParams)).toEqual({
      lat: "53.55",
      lon: "9.99",
      units: "metric",
      lang: "pt_br",
      appid: "abc",
    });
  });

  it("tells a rejected key apart from an outage", async () => {
    mockFetch.mockResolvedValueOnce(new Response(null, { status: 401 }));
    expect(await fetchWeather("bad", { lat: 0, lon: 0 }, "de")).toEqual({
      ok: false,
      reason: "badKey",
    });

    mockFetch.mockResolvedValueOnce(new Response(null, { status: 503 }));
    expect(await fetchWeather("abc", { lat: 0, lon: 0 }, "de")).toEqual({
      ok: false,
      reason: "unavailable",
    });

    mockFetch.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect(await fetchWeather("abc", { lat: 0, lon: 0 }, "de")).toEqual({
      ok: false,
      reason: "unavailable",
    });

    mockFetch.mockResolvedValueOnce(new Response("<html>"));
    expect(await fetchWeather("abc", { lat: 0, lon: 0 }, "de")).toEqual({
      ok: false,
      reason: "unavailable",
    });

    mockFetch.mockResolvedValueOnce(Response.json({ ...answer, weather: [] }));
    expect(await fetchWeather("abc", { lat: 0, lon: 0 }, "de")).toEqual({
      ok: false,
      reason: "unavailable",
    });
  });
});

describe("the user's Weather Key", () => {
  it("asks no one for Weather while the user has no key", async () => {
    mocks.results.push([{ key: null }]);

    expect(await getWeather("u1", { lat: 0, lon: 0 }, "de")).toEqual({
      ok: false,
      reason: "noKey",
    });
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("fetches with the user's own saved key", async () => {
    mocks.results.push([{ key: "mine" }]);
    mockFetch.mockResolvedValue(Response.json(answer));

    expect((await getWeather("u1", { lat: 1, lon: 2 }, "de")).ok).toBe(true);
    expect(asked().searchParams.get("appid")).toBe("mine");
  });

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

    mockFetch.mockResolvedValueOnce(Response.json(answer));
    expect(await saveWeatherKey("u1", "mine", "de")).toEqual({ ok: true });
    expect(asked().searchParams.get("appid")).toBe("bad");
    expect(new URL(mockFetch.mock.calls[1]?.[0] as string).searchParams.get("appid")).toBe("mine");

    expect(await saveWeatherKey("u1", null, "de")).toEqual({ ok: true });
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(sets()).toEqual([{ openweatherApiKey: "mine" }, { openweatherApiKey: null }]);
  });
});
