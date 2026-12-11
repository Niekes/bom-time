import { describe, expect, it } from "vite-plus/test";

import { matchVoiceCommand, parseVoiceCommand } from "@/lib/voice-command";

describe("parseVoiceCommand", () => {
  it("reads open and play in German", () => {
    expect(parseVoiceCommand("Öffne das Granola Rezept", "de")).toEqual({
      action: "open",
      words: ["granola"],
    });
    expect(parseVoiceCommand("spiel Menos é Mais", "de")).toEqual({
      action: "play",
      words: ["menos", "mais"],
    });
    expect(parseVoiceCommand("geh zu den Favoriten", "de")).toEqual({
      action: "open",
      words: ["favoriten"],
    });
  });

  it("reads open and play in Portuguese", () => {
    expect(parseVoiceCommand("bota Menos é Mais", "pt-BR")).toEqual({
      action: "play",
      words: ["menos", "mais"],
    });
    expect(parseVoiceCommand("abre a receita de granola", "pt-BR")).toEqual({
      action: "open",
      words: ["granola"],
    });
  });

  it("opens the whole sentence when no verb leads", () => {
    expect(parseVoiceCommand("Granola", "de")).toEqual({ action: "open", words: ["granola"] });
  });

  it("hears nothing in a sentence without words", () => {
    expect(parseVoiceCommand(" … ", "pt-BR")).toEqual({ action: "open", words: [] });
  });

  it("does not take a verb out of a word that starts with it", () => {
    expect(parseVoiceCommand("Spielzeug", "de")).toEqual({ action: "open", words: ["spielzeug"] });
  });
});

const entries = [
  { title: "Granola", kind: "recipe" },
  { title: "Bolo de cenoura", kind: "recipe" },
  { title: "Menos é Mais", subtitle: "Grupo Menos é Mais", kind: "song" },
  { title: "Mais uma vez", subtitle: "Renato Russo", kind: "song" },
];

describe("matchVoiceCommand", () => {
  it("is sure of a match despite a typo", () => {
    const { hits, sure } = matchVoiceCommand(entries, ["gronola"]);
    expect(hits.map((hit) => hit.title)).toEqual(["Granola"]);
    expect(sure).toBe(true);
  });

  it("is sure when only one entry holds every word", () => {
    const { hits, sure } = matchVoiceCommand(entries, ["menos", "mais"]);
    expect(hits.map((hit) => hit.title)).toEqual(["Menos é Mais", "Mais uma vez"]);
    expect(sure).toBe(true);
  });

  it("matches a short word only where a word starts", () => {
    expect(matchVoiceCommand(entries, ["ai"]).hits).toEqual([]);
    expect(matchVoiceCommand(entries, ["bo"]).hits.map((hit) => hit.title)).toEqual([
      "Bolo de cenoura",
    ]);
  });

  it("asks when several hold every word", () => {
    const { hits, sure } = matchVoiceCommand(entries, ["mais"]);
    expect(hits).toHaveLength(2);
    expect(sure).toBe(false);
  });

  it("finds nothing for no words or no match", () => {
    expect(matchVoiceCommand(entries, []).hits).toEqual([]);
    expect(matchVoiceCommand(entries, ["pizza"]).hits).toEqual([]);
  });

  it("offers at most four", () => {
    const many = Array.from({ length: 6 }, (_, index) => ({ title: `Mais ${String(index)}` }));
    expect(matchVoiceCommand(many, ["mais"]).hits).toHaveLength(4);
  });
});
