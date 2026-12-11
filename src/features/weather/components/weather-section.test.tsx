// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { WeatherSection } from "@/features/weather/components/weather-section";
import { WeatherTestWrapper as wrapper } from "@/features/weather/utils/test-wrapper";

// The phone's storage, behind ahooks' hook, which client code (and so these tests) must use
const { stored } = vi.hoisted(() => ({ stored: new Map<string, unknown>() }));
vi.mock("ahooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("ahooks")>()),
  useLocalStorageState: (key: string) => [stored.get(key)],
}));

afterEach(() => {
  cleanup();
  stored.clear();
});

describe("WeatherSection", () => {
  it("names when the phone last read the Weather, under the Weather's heading", async () => {
    stored.set("bom-time:weather", { weather: { readAt: "2026-12-07T13:05:00Z" } });
    render(<WeatherSection />, { wrapper });

    expect(await screen.findByText("Zuletzt aktualisiert")).toBeTruthy();
    expect(screen.getByText(/^07\.12\., \d\d:\d\d$/)).toBeTruthy();
    expect(screen.getByText("Wetter")).toBeTruthy();
  });

  it("is not there at all before a first reading, not even its heading", () => {
    const { container } = render(<WeatherSection />, { wrapper });

    expect(container.textContent).toBe("");
  });
});
