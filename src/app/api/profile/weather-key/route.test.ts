import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetUser, mockSave } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(),
  mockSave: vi.fn<(userId: string, key: string | null, locale: string) => Promise<unknown>>(),
}));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("@/features/weather/server/weather", () => ({ saveWeatherKey: mockSave }));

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
  mockSave.mockResolvedValue({ ok: true });
});

describe("PUT /api/profile/weather-key", () => {
  it("rejects a visitor", async () => {
    mockGetUser.mockResolvedValue(null);

    expect((await put({ key: KEY })).status).toBe(401);
    expect(mockSave).not.toHaveBeenCalled();
  });

  it("rejects anything that is not an OpenWeather key", async () => {
    for (const key of ["", "short", `${KEY}0`, "z".repeat(32), 42]) {
      expect((await put({ key })).status).toBe(400);
    }
    expect((await put({})).status).toBe(400);
    expect(mockSave).not.toHaveBeenCalled();
  });

  it("saves the key trimmed, in the user's Language, and never answers with it", async () => {
    const res = await put({ key: ` ${KEY} ` });

    expect(await res.json()).toEqual({ saved: true });
    expect(mockSave).toHaveBeenCalledWith("u1", KEY, "de");
  });

  it("names why OpenWeather refused or could not check the key", async () => {
    mockSave.mockResolvedValueOnce({ ok: false, reason: "badKey" });
    const refused = await put({ key: KEY });
    expect(refused.status).toBe(422);
    expect(await refused.json()).toEqual({ error: "badKey" });

    mockSave.mockResolvedValueOnce({ ok: false, reason: "unavailable" });
    expect((await put({ key: KEY })).status).toBe(502);
  });

  it("removes the key", async () => {
    const res = await put({ key: null });

    expect(await res.json()).toEqual({ saved: false });
    expect(mockSave).toHaveBeenCalledWith("u1", null, "de");
  });
});
