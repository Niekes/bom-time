// shortcut: reads this much to find the header (YouTube's is a few hundred bytes at the start); a
// header past it plays with the length it states, so read on to it if one shows
const HEADER_BYTES = 64 * 1024;
// The boxes that state the length, and where in each it is: for a box of version 0 and of version 1
const LENGTH_AT = new Map<string, readonly [number, number]>([
  ["mvhd", [24, 32]],
  ["tkhd", [28, 36]],
  ["mdhd", [24, 32]],
]);
// The boxes on the way to them
const HOLDERS = new Set(["moov", "trak", "mdia"]);

type Box = { type: string; at: number; end: number };

// The boxes from `from` to `to` (MP4: each starts with its size and type); stops at one it cannot read
const boxesIn = (head: Uint8Array<ArrayBuffer>, from: number, to: number) => {
  const view = new DataView(head.buffer);
  const boxes: Box[] = [];
  for (let at = from, end = 0; at + 8 <= to; at = end) {
    end = at + view.getUint32(at);
    // A 64-bit or open-ended size, or a box past what was read
    if (end < at + 8 || end > to) break;
    boxes.push({ type: String.fromCodePoint(...head.subarray(at + 4, at + 8)), at, end });
  }
  return boxes;
};

// Where each length the header states sits, and how many bytes it takes
// The boxes inside a box, after its own size and type
const insideOf = (head: Uint8Array<ArrayBuffer>, box: Box) => boxesIn(head, box.at + 8, box.end);

const lengthsIn = (head: Uint8Array<ArrayBuffer>, holder: Box): { at: number; size: number }[] =>
  insideOf(head, holder).flatMap((box) => {
    if (HOLDERS.has(box.type)) return lengthsIn(head, box);
    const offsets = LENGTH_AT.get(box.type);
    if (!offsets) return [];
    // The box's version, its first byte: 1 states times and lengths in 64 bits
    const wide = head[box.at + 8] === 1;
    return [{ at: box.at + offsets[wide ? 1 : 0], size: wide ? 8 : 4 }];
  });

/**
 * The sound file with the length its header states cleared, when it is fragmented as YouTube's sound
 * streams are (ADR 0028): Apple's player reads twice the length from it (213 s → 426 s, 360 s → 719 s
 * on macOS) and plays silence for the second half; without it, it adds up the fragments and gets it
 * right, as every other player does. Any other file comes back as it is.
 */
export const withoutStatedLength = async (file: Blob) => {
  const head = new Uint8Array(await file.slice(0, HEADER_BYTES).arrayBuffer());
  const moov = boxesIn(head, 0, head.length).find(({ type }) => type === "moov");
  const fragmented = moov && insideOf(head, moov).some(({ type }) => type === "mvex");
  if (!fragmented) return file;
  for (const { at, size } of lengthsIn(head, moov)) head.fill(0, at, at + size);
  return new Blob([head, file.slice(head.length)], { type: file.type });
};
