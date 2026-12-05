import { describe, expect, it } from "vite-plus/test";

import { isLocale, negotiateLocale } from "./config";

describe("isLocale", () => {
  it("accepts only the supported locales", () => {
    expect(isLocale("de")).toBe(true);
    expect(isLocale("pt-PT")).toBe(true);
    expect(isLocale("pt")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });
});

describe("negotiateLocale", () => {
  it.each([
    ["pt-PT,pt;q=0.9,en;q=0.8", "pt-PT"],
    ["pt-BR", "pt-PT"],
    ["en-US,en;q=0.9,pt;q=0.8", "pt-PT"],
    ["de-AT,pt;q=0.8", "de"],
    ["en-US,en;q=0.9", "de"],
    ["", "de"],
    [null, "de"],
  ])("maps %j to %s", (header, locale) => {
    expect(negotiateLocale(header)).toBe(locale);
  });
});
