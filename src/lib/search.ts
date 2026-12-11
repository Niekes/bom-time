import { findRanges, score, toSegments } from "lucid-search";

const MAX_HITS = 20;

/** Below this many letters or digits a word matches only where a word starts: fuzzy, it would match almost anything. */
const MIN_FUZZY_LENGTH = 3;

const isFuzzy = (word: string) => (word.match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= MIN_FUZZY_LENGTH;

const find = (text: string, words: string[]) => {
  const fuzzy = words.filter(isFuzzy);
  const short = words.filter((word) => !isFuzzy(word));
  return [
    ...(fuzzy.length > 0 ? findRanges(text, fuzzy, { typos: 2 }) : []),
    ...(short.length > 0 ? findRanges(text, short, { wordStart: true }) : []),
  ].sort((a, b) => a.start - b.start);
};

/**
 * The Search's ranking (glossary: Search): the entries whose title or subtitle matches the query,
 * accents and case ignored and typos allowed, best first and at most 20, each with the pieces to mark.
 */
export const rankSearch = <T extends { title: string; subtitle?: string | undefined }>(
  entries: readonly T[],
  query: string,
) => {
  const words = query.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return entries
    .flatMap((entry) => {
      const { title, subtitle } = entry;
      const titleRanges = find(title, words);
      const subtitleRanges = subtitle === undefined ? [] : find(subtitle, words);
      if (titleRanges.length + subtitleRanges.length === 0) return [];
      return [
        {
          entry,
          // The better of the two fields counts (glossary: Search)
          score: Math.max(
            score(title, titleRanges),
            subtitle ? score(subtitle, subtitleRanges) : 0,
          ),
          title: toSegments(title, titleRanges),
          subtitle: subtitle === undefined ? undefined : toSegments(subtitle, subtitleRanges),
        },
      ];
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_HITS);
};
