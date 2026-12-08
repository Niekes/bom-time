// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { WeatherPanel } from "@/features/weather/components/weather-panel";
import type { SavedReading, Weather } from "@/features/weather/types/weather";
import { WeatherTestWrapper as wrapper } from "@/features/weather/utils/test-wrapper";

// The phone's storage, behind ahooks' hook, which client code (and so these tests) must use
const { stored } = vi.hoisted(() => ({ stored: new Map<string, unknown>() }));
vi.mock("ahooks", async (importOriginal) => {
  const { useState } = await import("react");
  return {
    ...(await importOriginal<typeof import("ahooks")>()),
    useLocalStorageState: (key: string) => {
      const [value, setValue] = useState(() => stored.get(key));
      return [
        value,
        (next: unknown) => {
          stored.set(key, next);
          setValue(next);
        },
      ];
    },
  };
});

const fetchMock = vi.fn<typeof fetch>();
const locate = vi.fn<Geolocation["getCurrentPosition"]>();

const HOUR = 60 * 60 * 1000;

const weather = (over: Partial<Weather> = {}): Weather => ({
  place: "Hamburg",
  temperature: 8,
  condition: "rain",
  isDay: false,
  readAt: new Date().toISOString(),
  forecast: null,
  ...over,
});

const at = (latitude: number, longitude: number) => {
  locate.mockImplementation((resolve) => {
    resolve({ coords: { latitude, longitude } } as GeolocationPosition);
  });
};

const deny = () => {
  locate.mockImplementation((_resolve, reject) => {
    reject?.({ code: 1 } as GeolocationPositionError);
  });
};

const save = (reading: SavedReading) => {
  stored.set("bom-time:weather", reading);
};

// A fresh Response each call: a body is read only once
const answer = (body: unknown, status = 200) => {
  fetchMock.mockImplementation(() => Promise.resolve(Response.json(body, { status })));
};

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("navigator", { onLine: true, geolocation: { getCurrentPosition: locate } });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  stored.clear();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("WeatherPanel reading anew", () => {
  it("shows the Weather, the five days and when it was read, and keeps it on the phone", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-07T15:00:00Z"));
    at(53.551086, 9.993682);
    const read = weather({
      readAt: "2026-12-07T13:05:00Z",
      forecast: [
        { date: "2026-12-07", sky: "clear", high: 8, low: 3 },
        { date: "2026-12-08", sky: "clouds", high: 7, low: 1 },
        { date: "2026-12-09", sky: "fog", high: 6, low: 0 },
        { date: "2026-12-10", sky: "rain", high: 5, low: -1 },
        { date: "2026-12-11", sky: "snow", high: 4, low: -3 },
      ],
    });
    answer(read);
    render(<WeatherPanel hasKey />, { wrapper });

    expect(await screen.findByText("8 °C")).toBeTruthy();
    expect(screen.getByText("Hamburg")).toBeTruthy();
    const days = screen.getByRole("list", { name: "Die nächsten fünf Tage" });
    expect(days.children).toHaveLength(5);
    expect(days.children[0]?.textContent).toBe("HeuteKlar8° / 3°");
    expect(screen.getByText("Schnee")).toBeTruthy();
    // Rounded before it leaves the phone
    expect(fetchMock).toHaveBeenCalledWith("/api/weather?lat=53.55&lon=9.99", undefined);
    expect(stored.get("bom-time:weather")).toEqual({
      weather: read,
      lat: 53.55,
      lon: 9.99,
    });
  });
});

describe("WeatherPanel drawing and reading again", () => {
  it("draws and names the Sky in the app's words: a moon on a clear night, fog for the rarer kinds", async () => {
    at(0, 0);
    for (const [condition, isDay, icon, sky] of [
      ["clear", false, "moon", "Klar"],
      ["clear", true, "sun", "Klar"],
      ["rain", true, "cloud-rain", "Regen"],
      ["smoke", true, "cloud-fog", "Nebel"],
    ] as const) {
      fetchMock.mockResolvedValueOnce(Response.json(weather({ condition, isDay })));
      render(<WeatherPanel hasKey />, { wrapper });
      expect(await screen.findByText(sky)).toBeTruthy();
      // Lucide names each icon in its class
      expect(document.querySelector(`.lucide-${icon}`)).toBeTruthy();
      expect(screen.queryByRole("list")).toBeNull();
      cleanup();
      // Or the next round shows the reading this one kept
      stored.clear();
    }
  });

  it("reads anew once the saved reading is six hours old, or 25 km away", async () => {
    at(53.55, 9.99);
    answer(weather({ place: "Neu" }));
    save({
      weather: weather({ readAt: new Date(Date.now() - 6 * HOUR).toISOString() }),
      lat: 53.55,
      lon: 9.99,
    });
    render(<WeatherPanel hasKey />, { wrapper });
    expect(await screen.findByText("Neu")).toBeTruthy();
    cleanup();

    // Hamburg to Lübeck, about 57 km
    save({ weather: weather(), lat: 53.87, lon: 10.69 });
    render(<WeatherPanel hasKey />, { wrapper });
    expect(await screen.findByText("Neu")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("WeatherPanel showing the saved reading", () => {
  it("leaves out the days already past when the saved reading is from yesterday", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-08T09:00:00Z"));
    at(53.55, 9.99);
    answer({ error: "limit" }, 429);
    const forecast = ["07", "08", "09", "10", "11"].map((day) => ({
      date: `2026-12-${day}`,
      sky: "clear" as const,
      high: 5,
      low: 1,
    }));
    save({ weather: weather({ readAt: "2026-12-07T15:00:00Z", forecast }), lat: 53.55, lon: 9.99 });
    render(<WeatherPanel hasKey />, { wrapper });

    const days = await screen.findByRole("list", { name: "Die nächsten fünf Tage" });
    expect(days.children).toHaveLength(4);
    expect(days.children[0]?.textContent).toMatch(/^Heute/);
    cleanup();

    vi.setSystemTime(new Date("2026-12-20T09:00:00Z"));
    render(<WeatherPanel hasKey />, { wrapper });
    expect(await screen.findByText("8 °C")).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("asks no one while the saved reading is young and near", async () => {
    at(53.6, 10.05);
    save({ weather: weather({ place: "Gespeichert" }), lat: 53.55, lon: 9.99 });
    render(<WeatherPanel hasKey />, { wrapper });

    expect(await screen.findByText("Gespeichert")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows a young reading when the location is not shared", async () => {
    deny();
    save({ weather: weather({ place: "Gespeichert" }), lat: 53.55, lon: 9.99 });
    render(<WeatherPanel hasKey />, { wrapper });

    expect(await screen.findByText("Gespeichert")).toBeTruthy();
  });

  it("shows even an old reading once today's calls are used up", async () => {
    at(53.55, 9.99);
    answer({ error: "limit" }, 429);
    const old = new Date(Date.now() - 20 * HOUR).toISOString();
    save({ weather: weather({ place: "Alt", readAt: old }), lat: 53.55, lon: 9.99 });
    render(<WeatherPanel hasKey />, { wrapper });

    expect(await screen.findByText("Alt")).toBeTruthy();
  });
});

describe("WeatherPanel without a Weather", () => {
  it("points to Profile without a Weather Key and never asks for the location", () => {
    render(<WeatherPanel hasKey={false} />, { wrapper });

    expect(screen.getByRole("link", { name: "Im Profil eintragen" }).getAttribute("href")).toBe(
      "/dashboard/profile",
    );
    expect(locate).not.toHaveBeenCalled();
  });

  it("says so when the location is not shared and no young reading is saved", async () => {
    deny();
    save({ weather: weather({ readAt: "2026-01-01T00:00:00Z" }), lat: 0, lon: 0 });
    render(<WeatherPanel hasKey />, { wrapper });

    expect(await screen.findByText(/Standorts/)).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("says when today's calls are used up and nothing is saved", async () => {
    at(0, 0);
    answer({ error: "limit" }, 429);
    render(<WeatherPanel hasKey />, { wrapper });

    expect(await screen.findByText(/keine Abfrage mehr/)).toBeTruthy();
  });

  it("points to Profile when OpenWeather refuses the key, and only says unavailable otherwise", async () => {
    at(0, 0);
    answer({ error: "badKey" }, 422);
    render(<WeatherPanel hasKey />, { wrapper });
    expect(await screen.findByRole("link", { name: "Schlüssel prüfen" })).toBeTruthy();
    cleanup();

    answer({ error: "unavailable" }, 502);
    render(<WeatherPanel hasKey />, { wrapper });
    expect(await screen.findByText(/nicht verfügbar/)).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("shows nothing Offline", () => {
    vi.stubGlobal("navigator", { onLine: false, geolocation: { getCurrentPosition: locate } });
    const { container } = render(<WeatherPanel hasKey />, { wrapper });

    expect(container.textContent).toBe("");
  });
});
