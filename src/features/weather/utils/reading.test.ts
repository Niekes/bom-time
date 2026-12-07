import { describe, expect, it } from "vite-plus/test";

import type { SavedReading } from "@/features/weather/types/weather";

import { distanceKm, isFresh } from "./reading";

const readAt = (iso: string) =>
  ({ weather: { readAt: iso }, lat: 0, lon: 0 }) as unknown as SavedReading;

describe("reading", () => {
  it("measures distances on the globe", () => {
    // Hamburg to Berlin is about 255 km as the crow flies; Hamburg to Lübeck about 57
    expect(distanceKm({ lat: 53.55, lon: 9.99 }, { lat: 52.52, lon: 13.4 })).toBeCloseTo(255, -1);
    expect(distanceKm({ lat: 53.55, lon: 9.99 }, { lat: 53.87, lon: 10.69 })).toBeCloseTo(57, -1);
    expect(distanceKm({ lat: 1, lon: 1 }, { lat: 1, lon: 1 })).toBe(0);
  });

  it("keeps a reading fresh for six hours", () => {
    const now = Date.parse("2026-12-07T18:00:00Z");
    expect(isFresh(readAt("2026-12-07T12:00:01Z"), now)).toBe(true);
    expect(isFresh(readAt("2026-12-07T12:00:00Z"), now)).toBe(false);
  });
});
