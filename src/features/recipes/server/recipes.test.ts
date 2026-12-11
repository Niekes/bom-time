import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = await vi.hoisted(async () => (await import("@/lib/db/test-db")).createDbMock());

vi.mock("@/lib/db/drizzle", () => ({ db: mocks.chain }));

const { getRecipe, listRecipes, pictureAssetOf } = await import("./recipes");

const version = (title: string) => ({ title, ingredients: [], preparation: "" });

beforeEach(() => {
  mocks.reset();
});

describe("listRecipes", () => {
  it("lists the Recipes by their title in the reader's Language", async () => {
    mocks.results.push([
      { slug: "granola", de: version("Granola"), pt: version("Granola"), pictureAssetId: "a" },
      {
        slug: "bolo",
        de: version("Möhrenkuchen"),
        pt: version("Bolo de cenoura"),
        pictureAssetId: null,
      },
      { slug: "empty", de: null, pt: null, pictureAssetId: null },
    ]);

    expect(await listRecipes("pt-BR")).toEqual([
      { slug: "bolo", title: "Bolo de cenoura", pictureAssetId: null },
      { slug: "granola", title: "Granola", pictureAssetId: "a" },
    ]);
  });
});

describe("getRecipe", () => {
  it("gives one Recipe in the reader's Language, and nothing for an unknown slug", async () => {
    mocks.results.push(
      [{ slug: "granola", de: version("Granola"), pt: null, pictureAssetId: null }],
      [],
    );

    expect(await getRecipe("granola", "pt-BR")).toEqual({
      ...version("Granola"),
      fallback: true,
      pictureAssetId: null,
    });
    expect(await getRecipe("unknown", "de")).toBeNull();
  });
});

describe("pictureAssetOf", () => {
  it("gives the Recipe Picture's Immich asset, or null without one", async () => {
    mocks.results.push([{ assetId: "a1" }], [{ assetId: null }], []);

    expect(await pictureAssetOf("granola")).toBe("a1");
    expect(await pictureAssetOf("bolo")).toBeNull();
    expect(await pictureAssetOf("unknown")).toBeNull();
  });
});
