import { describe, expect, it } from "vite-plus/test";

import { colorScheme } from "@/lib/theme";

describe("colorScheme", () => {
  it("pins light or dark, and leaves both to the system for System, no cookie or a forged one", () => {
    expect(colorScheme("light")).toBe("light");
    expect(colorScheme("dark")).toBe("dark");
    expect(colorScheme("system")).toBe("light dark");
    expect(colorScheme(undefined)).toBe("light dark");
    expect(colorScheme("sepia")).toBe("light dark");
  });
});
