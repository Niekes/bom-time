import { describe, expect, it } from "vite-plus/test";

import { watchedShare } from "@/features/music/utils/progress";

describe("watchedShare", () => {
  it("is the seen share of the video, capped at 1", () => {
    expect(watchedShare({ position: 50, duration: 200 })).toBe(0.25);
    expect(watchedShare({ position: 210, duration: 200 })).toBe(1);
    expect(watchedShare({ position: 5, duration: 0 })).toBe(0);
  });
});
