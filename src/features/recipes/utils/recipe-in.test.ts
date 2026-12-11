import { describe, expect, it } from "vite-plus/test";

import { recipeIn } from "./recipe-in";

const de = { title: "Granola", ingredients: ["300 g Haferflocken"], preparation: "Mischen." };
const pt = { title: "Granola", ingredients: ["300 g de aveia"], preparation: "Misture." };

describe("recipeIn", () => {
  it("shows a Recipe in the reader's Language", () => {
    expect(recipeIn({ de, pt }, "pt-BR")).toEqual({ ...pt, fallback: false });
    expect(recipeIn({ de, pt }, "de")).toEqual({ ...de, fallback: false });
  });

  it("falls back to the other version when the reader's is missing", () => {
    expect(recipeIn({ de, pt: null }, "pt-BR")).toEqual({ ...de, fallback: true });
    expect(recipeIn({ de: null, pt }, "de")).toEqual({ ...pt, fallback: true });
  });

  it("has nothing to show without either version", () => {
    expect(recipeIn({ de: null, pt: null }, "de")).toBeNull();
  });
});
