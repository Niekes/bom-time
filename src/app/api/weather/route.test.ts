import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetUser, mockGetWeather } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(),
  mockGetWeather: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
}));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("@/features/weather/server/weather", () => ({ getWeather: mockGetWeather }));

const { GET } = await import("@/app/api/weather/route");

const get = (search: string) => GET(new Request(`http://localhost/api/weather?${search}`), {});

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser.mockResolvedValue({ id: "u1", locale: "pt-BR" });
});

describe("GET /api/weather", () => {
  it("rejects a visitor", async () => {
    mockGetUser.mockResolvedValue(null);

    expect((await get("lat=1&lon=2")).status).toBe(401);
    expect(mockGetWeather).not.toHaveBeenCalled();
  });

  it("rejects missing or impossible coordinates", async () => {
    for (const search of ["", "lat=1", "lat=91&lon=0", "lat=0&lon=-181", "lat=x&lon=0"]) {
      expect((await get(search)).status).toBe(400);
    }
    expect(mockGetWeather).not.toHaveBeenCalled();
  });

  it("asks with the coordinates rounded to about a kilometre, in the user's Language", async () => {
    const weather = {
      place: "Recife",
      temperature: 29,
      condition: "clear",
      description: "céu limpo",
      isDay: true,
    };
    mockGetWeather.mockResolvedValue({ ok: true, weather });

    const res = await get("lat=-8.047562&lon=-34.876964");

    expect(await res.json()).toEqual(weather);
    expect(mockGetWeather).toHaveBeenCalledWith("u1", { lat: -8.05, lon: -34.88 }, "pt-BR");
  });

  it("names why there is no Weather", async () => {
    for (const [reason, status] of [
      ["noKey", 409],
      ["badKey", 422],
      ["unavailable", 502],
      ["limit", 429],
    ] as const) {
      mockGetWeather.mockResolvedValueOnce({ ok: false, reason });
      const res = await get("lat=0&lon=0");
      expect(res.status).toBe(status);
      expect(await res.json()).toEqual({ error: reason });
    }
  });
});
