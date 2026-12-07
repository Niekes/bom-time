// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { WeatherPanel } from "@/features/weather/components/weather-panel";
import { WeatherTestWrapper as wrapper } from "@/features/weather/utils/test-wrapper";

const fetchMock = vi.fn<typeof fetch>();
const locate = vi.fn<Geolocation["getCurrentPosition"]>();

const at = (latitude: number, longitude: number) => {
  locate.mockImplementation((resolve) => {
    resolve({ coords: { latitude, longitude } } as GeolocationPosition);
  });
};

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("navigator", { onLine: true, geolocation: { getCurrentPosition: locate } });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("WeatherPanel", () => {
  it("shows the Weather where the phone is", async () => {
    at(53.5511, 9.9937);
    fetchMock.mockResolvedValue(
      Response.json({
        place: "Hamburg",
        temperature: 8,
        condition: "rain",
        description: "leichter Regen",
        isDay: false,
      }),
    );
    render(<WeatherPanel hasKey />, { wrapper });

    expect(await screen.findByText("8 °C")).toBeTruthy();
    expect(screen.getByText("Hamburg")).toBeTruthy();
    expect(screen.getByText("leichter Regen")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("/api/weather?lat=53.5511&lon=9.9937", undefined);
  });

  it("draws the sky: a moon on a clear night, haze for the rarer kinds", async () => {
    at(0, 0);
    for (const [condition, isDay, picture] of [
      ["clear", false, "🌙"],
      ["clear", true, "☀️"],
      ["smoke", true, "🌫️"],
    ] as const) {
      fetchMock.mockResolvedValueOnce(
        Response.json({ place: "P", temperature: 1, condition, description: "d", isDay }),
      );
      render(<WeatherPanel hasKey />, { wrapper });
      expect(await screen.findByText(picture)).toBeTruthy();
      cleanup();
    }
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

  it("says so when the location is not shared, and asks no one", async () => {
    locate.mockImplementation((_resolve, reject) => {
      reject?.({ code: 1 } as GeolocationPositionError);
    });
    render(<WeatherPanel hasKey />, { wrapper });

    expect(await screen.findByText(/Standorts/)).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("points to Profile when OpenWeather refuses the key", async () => {
    at(0, 0);
    fetchMock.mockResolvedValue(Response.json({ error: "badKey" }, { status: 422 }));
    render(<WeatherPanel hasKey />, { wrapper });

    expect(await screen.findByRole("link", { name: "Schlüssel prüfen" })).toBeTruthy();
    expect(screen.getByText(/nicht verfügbar/)).toBeTruthy();
  });

  it("only says it is unavailable when OpenWeather does not answer", async () => {
    at(0, 0);
    fetchMock.mockResolvedValue(Response.json({ error: "unavailable" }, { status: 502 }));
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
