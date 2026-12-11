import { findRanges, score } from "lucid-search";

type Action = "open" | "play";

// The words that lead a Voice Command (glossary), per Language; a sentence without one opens
const VERBS = {
  de: {
    open: ["öffne", "öffnen", "zeig", "zeige", "geh zu", "gehe zu"],
    play: ["spiel", "spiele", "spielen", "bitte spiel"],
  },
  "pt-BR": {
    open: ["abre", "abrir", "mostra", "mostrar", "vai para", "vai pra"],
    play: ["bota", "toca", "tocar", "coloca", "põe"],
  },
} satisfies Record<string, Record<Action, string[]>>;

// Words that name no title: articles, the kinds and filler, in both Languages since people mix them
const FILLER = new Set(
  (
    "der die das den dem des ein eine einen mal bitte mir rezept song lied playlist seite " +
    "o a os as um uma de do da dos das no na e é me por favor receita música musica página " +
    "the recipe"
  ).split(" "),
);

const MAX_HITS = 4;

/** What a spoken sentence asks for: open or play, and the words of the title it names. */
export const parseVoiceCommand = (sentence: string, locale: keyof typeof VERBS) => {
  const words = sentence.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const verbs = Object.entries(VERBS[locale]).flatMap(([action, list]) =>
    list.map((verb) => ({ action: action as Action, length: verb.split(" ").length, verb })),
  );
  const lead = verbs.find(({ verb, length }) => words.slice(0, length).join(" ") === verb);
  return {
    action: lead?.action ?? "open",
    words: words.slice(lead?.length ?? 0).filter((word) => !FILLER.has(word)),
  };
};

/**
 * The entries a Voice Command's words name, best first and at most four, accents and case ignored
 * and typos allowed. `sure`: the first is the only one holding every word, so it needs no Choice.
 */
export const matchVoiceCommand = <T extends { title: string; subtitle?: string }>(
  entries: readonly T[],
  words: readonly string[],
) => {
  const ranked = entries
    .flatMap((entry) => {
      const text = `${entry.title} ${entry.subtitle ?? ""}`;
      // Short words only where a word starts: fuzzy, they would match almost anything
      const held = words.filter(
        (word) =>
          findRanges(text, word, word.length < 3 ? { wordStart: true } : { typos: 2 }).length > 0,
      ).length;
      return held === 0
        ? []
        : [
            {
              entry,
              held,
              score: score(entry.title, findRanges(entry.title, [...words], { typos: 2 })),
            },
          ];
    })
    .sort((a, b) => b.held - a.held || b.score - a.score);
  const all = ranked.filter((hit) => hit.held === words.length);
  return {
    hits: ranked.slice(0, MAX_HITS).map((hit) => hit.entry),
    sure: all.length === 1,
  };
};
