import { describe, expect, it } from "vite-plus/test";

import { resumeAt, watchedShare } from "@/features/music/utils/progress";

describe("resumeAt", () => {
  it("resumes at the saved position", () => {
    expect(resumeAt({ position: 61.5, duration: 200 })).toBe(61.5);
  });

  it("starts at 0 without Progress", () => {
    expect(resumeAt(null)).toBe(0);
  });

  it("starts over from 95% of the video on", () => {
    expect(resumeAt({ position: 189.9, duration: 200 })).toBe(189.9);
    expect(resumeAt({ position: 190, duration: 200 })).toBe(0);
    expect(resumeAt({ position: 200, duration: 200 })).toBe(0);
  });
});

describe("watchedShare", () => {
  it("is the seen share of the video, capped at 1", () => {
    expect(watchedShare({ position: 50, duration: 200 })).toBe(0.25);
    expect(watchedShare({ position: 210, duration: 200 })).toBe(1);
    expect(watchedShare({ position: 5, duration: 0 })).toBe(0);
  });
});
