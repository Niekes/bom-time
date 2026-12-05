import { describe, expect, it } from "vite-plus/test";

import { isLocale, negotiateLocale, requestLocale } from "./config";

describe("isLocale", () => {
  it("accepts only the supported locales", () => {
    expect(isLocale("de")).toBe(true);
    expect(isLocale("pt-BR")).toBe(true);
    expect(isLocale("pt")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });
});

describe("negotiateLocale", () => {
  it.each([
    ["pt-PT,pt;q=0.9,en;q=0.8", "pt-BR"],
    ["pt-BR", "pt-BR"],
    ["en-US,en;q=0.9,pt;q=0.8", "pt-BR"],
    ["de-AT,pt;q=0.8", "de"],
    ["en-US,en;q=0.9", "de"],
    ["", "de"],
    [null, "de"],
  ])("maps %j to %s", (header, locale) => {
    expect(negotiateLocale(header)).toBe(locale);
  });
});

describe("requestLocale", () => {
  it("prefers a valid cookie and falls back to the browser's language", () => {
    expect(requestLocale("pt-BR", "de")).toBe("pt-BR");
    expect(requestLocale("pt-PT", "pt")).toBe("pt-BR");
    expect(requestLocale(undefined, null)).toBe("de");
  });
});
