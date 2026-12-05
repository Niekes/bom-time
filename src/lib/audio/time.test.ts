import { describe, expect, it } from "vite-plus/test";

import { formatTime } from "@/lib/audio/time";

describe("formatTime", () => {
  it("shows m:ss, hours from one hour on, and a minus for time remaining", () => {
    expect(formatTime(65)).toBe("1:05");
    expect(formatTime(3725)).toBe("1:02:05");
    expect(formatTime(5, { hours: true })).toBe("0:00:05");
    expect(formatTime(5, { remaining: true })).toBe("−0:05");
    expect(formatTime(Number.NaN)).toBe("0:00");
  });
});
