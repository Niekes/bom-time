// Fallbacks for what Lightning CSS cannot lower for the Chromium 90 photo frame (docs/adr/0037):
// the translate/scale/rotate properties (Chrome 104), dvh/svh/lvh (Chrome 108) and safe alignment (Chrome 115).

const individual = ["translate", "rotate", "scale"];
const legacy = (prop) => `--legacy-${prop}`;
// Browsers that know `translate` never see the fallback, so modern rendering stays as it was
const UNSUPPORTED = "not (translate: 0)";

/** Split a value on top-level spaces: `var(--a) calc(1px + 2px)` → two parts. */
const parts = (value) => {
  const out = [""];
  let depth = 0;
  for (const ch of value.trim()) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (/\s/.test(ch) && depth === 0) {
      if (out.at(-1)) out.push("");
    } else out[out.length - 1] += ch;
  }
  return out;
};

const identity = { translate: "translate(0)", rotate: "rotate(0)", scale: "scale(1)" };
/** `translate: a b` → `translate(a, b)`; undefined for a form with no transform function here. */
const toFunction = (prop, value) => {
  if (value.trim() === "none") return identity[prop];
  const p = parts(value);
  if (p.length > (prop === "rotate" ? 1 : 3)) return undefined;
  return `${prop}${p.length === 3 ? "3d" : ""}(${p.join(", ")})`;
};

const composed = `${individual.map((p) => `var(${legacy(p)},)`).join(" ")} var(${legacy("transform")},)`;

/**
 * A rule's translate/rotate/scale/transform become custom properties that one `transform` composes,
 * in the order CSS applies them, so classes on the same element add up instead of overwriting.
 */
const fallbackRule = (rule, postcss) => {
  const decls = [];
  let important = false;
  rule.each((d) => {
    if (d.type !== "decl") return;
    const value =
      d.prop === "transform" ? d.value : individual.includes(d.prop) && toFunction(d.prop, d.value);
    if (!value) return;
    decls.push(postcss.decl({ prop: legacy(d.prop), value, important: d.important }));
    important ||= d.important;
  });
  if (decls.length === 0) return undefined;
  decls.push(postcss.decl({ prop: "transform", value: composed, important }));
  return rule.clone({ nodes: decls });
};

/** A keyframe's own translate/rotate/scale/transform become one `transform`. */
const fallbackKeyframe = (frame) => {
  const fns = [];
  for (const prop of [...individual, "transform"]) {
    frame.each((d) => {
      if (d.type !== "decl" || d.prop !== prop) return;
      fns.push(prop === "transform" ? d.value : toFunction(prop, d.value));
      d.remove();
    });
  }
  if (fns.length > 0) frame.append({ prop: "transform", value: fns.filter(Boolean).join(" ") });
};

const usesIndividual = (node) => {
  let found = false;
  node.walkDecls((d) => {
    found ||= individual.includes(d.prop);
  });
  return found;
};

/** @type {import("postcss").PluginCreator<void>} */
const plugin = () => ({
  postcssPlugin: "postcss-legacy-fallbacks",
  Once(root, { postcss }) {
    root.walkDecls((d) => {
      // A vh twin before each dynamic viewport unit: an older browser drops the line it cannot read
      if (/\d[dsl]v[hw]\b/.test(d.value))
        d.cloneBefore({ value: d.value.replace(/(\d)[dsl]v([hw])\b/g, "$1v$2") });
      // `safe center` (Chrome 115) becomes a plain `center`, which differs only on overflow. Behind
      // @supports, as Lightning CSS merges a plain line written before it away
      if (/^(un)?safe\s/.test(d.value) && d.parent.type === "rule") {
        const plain = d.clone({ value: d.value.replace(/^(un)?safe\s+/, "") });
        d.parent.after(
          postcss.atRule({
            name: "supports",
            params: UNSUPPORTED,
            nodes: [d.parent.clone({ nodes: [plain] })],
          }),
        );
      }
    });
    if (!usesIndividual(root)) return;

    const keyframes = [];
    const rules = [];
    root.walkAtRules(/keyframes$/, (k) => void keyframes.push(k));
    root.walkRules((r) => void (r.parent?.name?.endsWith("keyframes") || rules.push(r)));
    for (const k of keyframes.filter(usesIndividual)) {
      const copy = k.clone();
      copy.each((frame) => frame.type === "rule" && fallbackKeyframe(frame));
      k.after(postcss.atRule({ name: "supports", params: UNSUPPORTED, nodes: [copy] }));
    }
    // Every transform takes part too, or a transform class would overwrite a translate class
    for (const rule of rules) {
      const fallback = fallbackRule(rule, postcss);
      if (fallback)
        rule.after(postcss.atRule({ name: "supports", params: UNSUPPORTED, nodes: [fallback] }));
    }
    // Not inherited, so a child's own transform does not pick up its parent's translate
    root.prepend(
      ...[...individual, "transform"].map((p) =>
        postcss.atRule({
          name: "property",
          params: legacy(p),
          nodes: [
            postcss.decl({ prop: "syntax", value: '"*"' }),
            postcss.decl({ prop: "inherits", value: "false" }),
          ],
        }),
      ),
    );
  },
});
plugin.postcss = true;

export default plugin;
