import { describe, expect, it } from "vite-plus/test";

import type { SavedReading } from "@/features/weather/types/weather";

import { isFresh, isWorthShowing } from "./reading";

const readAt = (iso: string) => ({ weather: { readAt: iso } }) as unknown as SavedReading;

describe("reading", () => {
  it("keeps a reading fresh for ten minutes", () => {
    const now = Date.parse("2026-12-07T18:00:00Z");
    expect(isFresh(readAt("2026-12-07T17:50:01Z"), now)).toBe(true);
    expect(isFresh(readAt("2026-12-07T17:50:00Z"), now)).toBe(false);
  });

  it("keeps a reading worth showing, when no new one can be read, for six hours", () => {
    const now = Date.parse("2026-12-07T18:00:00Z");
    expect(isWorthShowing(readAt("2026-12-07T12:00:01Z"), now)).toBe(true);
    expect(isWorthShowing(readAt("2026-12-07T12:00:00Z"), now)).toBe(false);
  });
});
