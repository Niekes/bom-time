import { describe, expect, it } from "vite-plus/test";

import type { SkipSegment } from "@/features/music/types/skip";
import { skipTarget } from "@/features/music/utils/skip";

const segment = (id: string, start: number, end: number): SkipSegment => ({
  id,
  category: "sponsor",
  start,
  end,
});
const SPONSOR = segment("a", 10, 40);
const NONE = new Set<string>();

describe("skipTarget", () => {
  it("skips to the end of the segment the time is in", () => {
    expect(skipTarget(10, [SPONSOR], NONE)).toEqual({ segment: SPONSOR, to: 40 });
    expect(skipTarget(25.5, [SPONSOR], NONE)).toEqual({ segment: SPONSOR, to: 40 });
  });

  it("leaves the time alone outside every segment", () => {
    for (const time of [0, 9.9, 40, 100]) expect(skipTarget(time, [SPONSOR], NONE)).toBeNull();
  });

  it("skips adjacent and overlapping segments in one jump", () => {
    const intro = segment("b", 40, 55);
    const outro = segment("c", 50, 70);

    expect(skipTarget(12, [outro, SPONSOR, intro], NONE)).toEqual({ segment: SPONSOR, to: 70 });
  });

  it("lets a segment the user jumped back into play", () => {
    expect(skipTarget(12, [SPONSOR], new Set(["a"]))).toBeNull();
    // ...but still skips the next one when it runs into it
    const next = segment("b", 40, 60);
    expect(skipTarget(40, [SPONSOR, next], new Set(["a"]))).toEqual({ segment: next, to: 60 });
  });

  it("stops at the video's end for a segment that runs past it", () => {
    expect(skipTarget(15, [segment("a", 10, 300)], NONE, 200)).toEqual({
      segment: segment("a", 10, 300),
      to: 200,
    });
    expect(skipTarget(200, [segment("a", 10, 300)], NONE, 200)).toBeNull();
    // A seek that lands just short of the end
    expect(skipTarget(199.9, [segment("a", 10, 300)], NONE, 200)).toBeNull();
  });
});
