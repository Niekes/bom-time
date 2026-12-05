import { describe, expect, it } from "vite-plus/test";

import { formatDuration } from "@/features/music/utils/duration";

describe("formatDuration", () => {
  it.each([
    [0, "0:00"],
    [7, "0:07"],
    [187, "3:07"],
    [3600, "1:00:00"],
    [3725, "1:02:05"],
  ])("writes %i seconds as %s", (seconds, clock) => {
    expect(formatDuration(seconds)).toBe(clock);
  });
});
