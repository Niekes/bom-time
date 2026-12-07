import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetUser, mockFetchWeather, mockSetKey } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(),
  mockFetchWeather: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
  mockSetKey: vi.fn<(userId: string, key: string | null) => Promise<void>>(),
}));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("@/features/weather/server/weather", () => ({
  fetchWeather: mockFetchWeather,
  setWeatherKey: mockSetKey,
}));

const { PUT } = await import("@/app/api/profile/weather-key/route");

const KEY = "0123456789abcdef0123456789abcdef";

const put = (body: unknown) =>
  PUT(
    new Request("http://localhost/api/profile/weather-key", {
      method: "PUT",
      body: JSON.stringify(body),
    }),
    {},
  );

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser.mockResolvedValue({ id: "u1", locale: "de" });
  mockFetchWeather.mockResolvedValue({ ok: true, weather: {} });
});

describe("PUT /api/profile/weather-key", () => {
  it("rejects a visitor", async () => {
    mockGetUser.mockResolvedValue(null);

    expect((await put({ key: KEY })).status).toBe(401);
    expect(mockSetKey).not.toHaveBeenCalled();
  });

  it("rejects anything that is not an OpenWeather key", async () => {
    for (const key of ["", "short", `${KEY}0`, "z".repeat(32), 42]) {
      expect((await put({ key })).status).toBe(400);
    }
    expect((await put({})).status).toBe(400);
    expect(mockSetKey).not.toHaveBeenCalled();
  });

  it("saves a key OpenWeather accepts, trimmed, and never answers with it", async () => {
    const res = await put({ key: ` ${KEY} ` });

    expect(await res.json()).toEqual({ saved: true });
    expect(mockFetchWeather.mock.calls[0]?.[0]).toBe(KEY);
    expect(mockSetKey).toHaveBeenCalledWith("u1", KEY);
  });

  it("keeps a key OpenWeather refuses, or cannot check, out of the database", async () => {
    mockFetchWeather.mockResolvedValueOnce({ ok: false, reason: "badKey" });
    const refused = await put({ key: KEY });
    expect(refused.status).toBe(422);
    expect(await refused.json()).toEqual({ error: "badKey" });

    mockFetchWeather.mockResolvedValueOnce({ ok: false, reason: "unavailable" });
    expect((await put({ key: KEY })).status).toBe(502);

    expect(mockSetKey).not.toHaveBeenCalled();
  });

  it("removes the key without asking OpenWeather", async () => {
    const res = await put({ key: null });

    expect(await res.json()).toEqual({ saved: false });
    expect(mockSetKey).toHaveBeenCalledWith("u1", null);
    expect(mockFetchWeather).not.toHaveBeenCalled();
  });
});
