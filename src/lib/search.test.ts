import { describe, expect, it } from "vite-plus/test";

import { rankSearch } from "@/lib/search";

const entry = (title: string, subtitle?: string) => ({ title, subtitle, href: `/${title}` });

const marked = (segments: { text: string; match: boolean }[] | undefined) =>
  segments?.filter((segment) => segment.match).map((segment) => segment.text);

describe("rankSearch", () => {
  it("finds a title despite accents, case and a typo, and marks what matched", () => {
    const [hit, ...rest] = rankSearch([entry("Feijoada"), entry("Bolo de cenoura")], "FEIJODA");

    expect(rest).toEqual([]);
    expect(hit?.entry.title).toBe("Feijoada");
    expect(marked(hit?.title)).toEqual(["Feijoada"]);
  });

  it("finds an entry by its subtitle, the Channel, and marks it there", () => {
    const [hit] = rankSearch([entry("Envolver", "Anitta"), entry("Garota", "Vanessa")], "anitta");

    expect(hit?.entry.title).toBe("Envolver");
    expect(marked(hit?.title)).toEqual([]);
    expect(marked(hit?.subtitle)).toEqual(["Anitta"]);
  });

  it("matches a short word only where a word starts", () => {
    const hits = rankSearch([entry("Feliz"), entry("Lina")], "li");

    expect(hits.map((hit) => hit.entry.title)).toEqual(["Lina"]);
    // Symbols are no letters: "&" is a short word too
    expect(marked(rankSearch([entry("Rock & Roll")], "&")[0]?.title)).toEqual(["&"]);
  });

  it("marks short and long words together, in the order they stand", () => {
    const [hit] = rankSearch([entry("Bolo de cenoura")], "cenoura de");

    expect(marked(hit?.title)).toEqual(["de", "cenoura"]);
  });

  it("ranks by the better of title and Channel, not by both together", () => {
    const hits = rankSearch([entry("Girl from Rio", "Girl from Rio"), entry("Rio")], "rio");

    expect(hits.map((hit) => hit.entry.title)).toEqual(["Rio", "Girl from Rio"]);
  });

  it("finds nothing for an empty query and at most 20 entries", () => {
    const many = Array.from({ length: 30 }, (_, index) => entry(`Samba ${String(index)}`));

    expect(rankSearch(many, "  ")).toEqual([]);
    expect(rankSearch(many, "samba")).toHaveLength(20);
  });
});
