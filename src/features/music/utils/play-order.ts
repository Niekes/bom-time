/**
 * The order a list's videos play in from the current one. With Shuffle the current video
 * comes first and every other one follows once, at random (Fisher-Yates); without, the list's
 * own order.
 */
export const playOrder = (
  videoIds: string[],
  current: string,
  shuffle: boolean,
  random = Math.random,
) => {
  if (!shuffle) return videoIds;
  const rest = videoIds.filter((id) => id !== current);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [rest[i], rest[j]] = [rest[j] as string, rest[i] as string];
  }
  return [current, ...rest];
};

/**
 * A kept order brought in line with the list as it is now: videos gone from it drop out (but the
 * current one, which still plays), new ones follow at the end. Unchanged, the same order.
 */
export const followList = (order: string[], videoIds: string[], current: string) => {
  const known = new Set(videoIds);
  const kept = order.filter((id) => id === current || known.has(id));
  const added = videoIds.filter((id) => !order.includes(id));
  return kept.length === order.length && added.length === 0 ? order : [...kept, ...added];
};

/**
 * The video after (1) or before (-1) the current one in the order, or null past an end. A
 * video not in the order (gone from Saved Videos) is followed by the order's first.
 */
export const neighbour = (order: string[], current: string, step: 1 | -1) =>
  order[order.indexOf(current) + step] ?? null;
