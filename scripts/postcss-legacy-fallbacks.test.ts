import postcss from "postcss";
import { describe, expect, it } from "vite-plus/test";

import plugin from "./postcss-legacy-fallbacks.mjs";

const run = async (css: string) => (await postcss([plugin]).process(css, { from: undefined })).css;
const squash = (css: string) => css.replace(/\s+/g, " ");

describe("postcss-legacy-fallbacks for viewport units and alignment", () => {
  it("adds a vh line before each dynamic viewport unit", async () => {
    expect(await run(".a{min-height:100dvh;height:calc(50svh - 1px)}")).toBe(
      ".a{min-height:100vh;min-height:100dvh;height:calc(50vh - 1px);height:calc(50svh - 1px)}",
    );
  });

  it("adds a plain keyword behind @supports for a safe or unsafe alignment", async () => {
    expect(await run(".a{justify-content:safe center}")).toBe(
      ".a{justify-content:safe center}@supports not (translate: 0){.a{justify-content:center}}",
    );
  });

  it("adds physical sides behind @supports for a logical shorthand", async () => {
    const css = await run(
      ".a{padding-inline:var(--s) 2px;margin-block:var(--s)!important}.b{inset:1px 2px}.c{border-inline-style:solid;border-inline:1px solid}",
    );
    expect(css).toContain("{.a{padding-left:var(--s);padding-right:2px}}");
    expect(css).toContain("{.a{margin-top:var(--s)!important;margin-bottom:var(--s)!important}}");
    expect(css).toContain("{.b{top:1px;right:2px;bottom:1px;left:2px}}");
    expect(css).toContain("{.c{border-left-style:solid;border-right-style:solid}}");
    expect(css).not.toContain("border-left:");
  });
});

describe("postcss-legacy-fallbacks for translate, rotate and scale", () => {
  it("leaves a stylesheet without translate, scale or rotate alone", async () => {
    expect(await run(".a{transform:rotate(1deg)}")).toBe(".a{transform:rotate(1deg)}");
  });

  it("composes translate, rotate, scale and transform into one transform behind @supports", async () => {
    const css = squash(
      await run(
        ".a{translate:var(--x) var(--y)}@media (width>1px){.b{rotate:45deg!important;scale:2}}.c{transform:skew(1deg)}",
      ),
    );
    const composed =
      "transform: var(--legacy-translate,) var(--legacy-rotate,) var(--legacy-scale,) var(--legacy-transform,)";
    expect(css).toContain('@property --legacy-translate{syntax:"*";inherits:false}');
    expect(css).toContain(
      `.a{translate:var(--x) var(--y)}@supports not (translate: 0){.a{--legacy-translate: translate(var(--x), var(--y));${composed}}}`,
    );
    expect(css).toContain(
      `@supports not (translate: 0){.b{--legacy-rotate: rotate(45deg) !important;--legacy-scale: scale(2);${composed} !important}}}`,
    );
    expect(css).toContain(`.c{--legacy-transform: skew(1deg);${composed}}`);
  });

  it("maps none, three values and forms with no function", async () => {
    const css = squash(
      await run(
        ".a{translate:none;scale:none;rotate:none}.b{translate:1px 2px 3px;scale:1 2 3}.c{rotate:x 45deg}",
      ),
    );
    expect(css).toContain(
      "--legacy-translate: translate(0);--legacy-scale: scale(1);--legacy-rotate: rotate(0);",
    );
    expect(css).toContain(
      "--legacy-translate: translate3d(1px, 2px, 3px);--legacy-scale: scale3d(1, 2, 3);",
    );
    expect(css).not.toContain(".c{--legacy");
  });

  it("rewrites keyframes into one transform per frame", async () => {
    const css = squash(
      await run(
        "@keyframes f{50%{translate:0 -.25rem;scale:2;transform:skew(1deg);opacity:1}to{opacity:0}}",
      ),
    );
    expect(css).toContain(
      "@supports not (translate: 0){@keyframes f{50%{opacity:1;transform:translate(0, -.25rem) scale(2) skew(1deg)}to{opacity:0}}}",
    );
  });
});
