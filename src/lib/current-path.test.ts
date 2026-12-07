import { describe, expect, it } from "vite-plus/test";

import { isCurrentPath } from "@/lib/current-path";

describe("isCurrentPath", () => {
  it("marks a page current on itself and, unless exact, on the pages below it", () => {
    expect(isCurrentPath("/music/library", "/music/library", false)).toBe(true);
    expect(isCurrentPath("/music/library/history", "/music/library", false)).toBe(true);
    expect(isCurrentPath("/music/library/history", "/music/library", true)).toBe(false);
  });

  it("never matches a page that only shares the start of its name, or no path at all", () => {
    expect(isCurrentPath("/music/libraryx", "/music/library", false)).toBe(false);
    expect(isCurrentPath(null, "/music", false)).toBe(false);
  });
});
