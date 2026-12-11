// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/lib/i18n/test-intl";

vi.mock("next-intl/server", () => ({ getLocale: () => Promise.resolve("de") }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  useRouter: () => ({ back: vi.fn<() => void>(), push: vi.fn<() => void>() }),
}));
const { mockGet } = vi.hoisted(() => ({
  mockGet: vi.fn<(slug: string, locale: string) => Promise<unknown>>(),
}));
vi.mock("@/features/recipes/server/recipes", () => ({ getRecipe: mockGet }));

const { default: RecipePage } = await import("@/app/(shell)/dashboard/recipes/[slug]/page");

const open = async (slug: string) =>
  render(await RecipePage({ params: Promise.resolve({ slug }) }), { wrapper: IntlWrapper });

const GRANOLA = {
  title: "Granola",
  ingredients: ["300 g Haferflocken", "1 Prise Salz"],
  preparation: "Mischen und backen.",
  pictureAssetId: "a1",
  fallback: false,
};

beforeEach(() => {
  mockGet.mockResolvedValue(GRANOLA);
});

describe("RecipePage", () => {
  it("shows the Recipe's picture, Ingredients line by line and Preparation", async () => {
    await open("granola");

    expect(mockGet).toHaveBeenCalledWith("granola", "de");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Granola");
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "300 g Haferflocken",
      "1 Prise Salz",
    ]);
    expect(screen.getByText("Mischen und backen.")).toBeTruthy();
    expect(screen.queryByText("Nur auf Portugiesisch verfügbar.")).toBeNull();
    expect(document.querySelector("img")?.getAttribute("src")).toMatch(
      /\/api\/recipes\/granola\/picture\?size=preview&v=a1$/,
    );
  });

  it("shows a placeholder once the picture cannot be loaded", async () => {
    await open("granola");
    fireEvent.error(document.querySelector("img") as HTMLImageElement);

    expect(document.querySelector("img")).toBeNull();
  });

  it("says so when the Recipe falls back to the other Language", async () => {
    mockGet.mockResolvedValue({ ...GRANOLA, fallback: true });
    await open("granola");

    expect(screen.getByText("Nur auf Portugiesisch verfügbar.")).toBeTruthy();
  });

  it("is not found for an unknown or malformed slug", async () => {
    mockGet.mockResolvedValue(null);
    await expect(open("unknown")).rejects.toThrow("NEXT_NOT_FOUND");
    mockGet.mockClear();
    await expect(open("../etc")).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mockGet).not.toHaveBeenCalled();
  });
});
