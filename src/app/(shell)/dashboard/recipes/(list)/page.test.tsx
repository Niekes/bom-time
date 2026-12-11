// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/lib/i18n/test-intl";
import { germanTranslations } from "@/lib/i18n/test-translations";

vi.mock("next-intl/server", () => ({
  getTranslations: germanTranslations,
  getLocale: () => Promise.resolve("pt-BR"),
}));
const { mockList } = vi.hoisted(() => ({
  mockList: vi.fn<(locale: string) => Promise<unknown>>(),
}));
vi.mock("@/features/recipes/server/recipes", () => ({ listRecipes: mockList }));

const { default: RecipesPage } = await import("@/app/(shell)/dashboard/recipes/(list)/page");

describe("RecipesPage", () => {
  it("lists the Recipes in the reader's Language, each opening its recipe", async () => {
    mockList.mockResolvedValue([
      { slug: "granola", title: "Granola", pictureAssetId: "a1" },
      { slug: "bolo", title: "Bolo de cenoura", pictureAssetId: null },
    ]);
    render(await RecipesPage(), { wrapper: IntlWrapper });

    expect(mockList).toHaveBeenCalledWith("pt-BR");
    expect(screen.getByRole("heading").textContent).toBe("Rezepte");
    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/dashboard/recipes/granola",
      "/dashboard/recipes/bolo",
    ]);
    expect(links[0]?.querySelector("img")?.getAttribute("src")).toMatch(
      /\/api\/recipes\/granola\/picture\?size=thumbnail&v=a1$/,
    );
    expect(links[1]?.querySelector("img")).toBeNull();
  });

  it("says so when there are no Recipes yet", async () => {
    mockList.mockResolvedValue([]);
    render(await RecipesPage(), { wrapper: IntlWrapper });

    expect(screen.getByText("Noch keine Rezepte.")).toBeTruthy();
  });
});
