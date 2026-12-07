import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vite-plus/test";

const css = readFileSync(path.join(import.meta.dirname, "globals.css"), "utf8");

// OKLCH to 8-bit sRGB (Björn Ottosson's OKLab matrices), the conversion a browser does
const oklchToRgb = (l: number, c: number, h: number) => {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const lms = [
    (l + 0.3963377774 * a + 0.2158037573 * b) ** 3,
    (l - 0.1055613458 * a - 0.0638541728 * b) ** 3,
    (l - 0.0894841775 * a - 1.291485548 * b) ** 3,
  ] as const;
  const linear = [
    4.0767416621 * lms[0] - 3.3077115913 * lms[1] + 0.2309699292 * lms[2],
    -1.2684380046 * lms[0] + 2.6097574011 * lms[1] - 0.3413193965 * lms[2],
    -0.0041960863 * lms[0] - 0.7034186147 * lms[1] + 1.707614701 * lms[2],
  ];
  return linear.map((x) => {
    const srgb = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
    return Math.round(Math.min(1, Math.max(0, srgb)) * 255);
  });
};

describe("globals.css", () => {
  it("checks the conversion against a known colour", () => {
    expect(oklchToRgb(1, 0, 0)).toEqual([255, 255, 255]);
  });

  it("gives Konsta the light --primary as its hex brand colour", () => {
    const [, l, c, h] =
      /--primary: light-dark\(oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)/.exec(css) ?? [];
    const [, hex] = /--color-brand-primary: #([\da-f]{6});/.exec(css) ?? [];
    const brand = [0, 2, 4].map((i) => Number.parseInt(hex?.slice(i, i + 2) ?? "", 16));

    expect(brand).toEqual(oklchToRgb(Number(l), Number(c), Number(h)));
  });
});
