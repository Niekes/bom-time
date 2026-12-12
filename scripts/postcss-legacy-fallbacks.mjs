// Fallbacks for what Lightning CSS cannot lower for the photo frame (docs/adr/0037, 0038): the
// translate/scale/rotate properties (Chrome 104), dvh/svh/lvh (Chrome 108), safe alignment (Chrome 115)
// and logical shorthands with var() (Chrome 87; Lightning CSS lowers only those without var()).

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

const LOGICAL = /^(margin|padding|inset|border)-(inline|block)(-(?:style|width|color))?$/;
/** `padding-inline: a b` → `{ "padding-left": a, "padding-right": b }`; the app is left to right only. */
const physical = (prop, value) => {
  const v = parts(value);
  if (prop === "inset") {
    const [top, right = top, bottom = top, left = right] = v;
    return { top, right, bottom, left };
  }
  const m = LOGICAL.exec(prop);
  // `border-inline` itself is one border for both sides, not two values
  if (!m || (m[1] === "border") !== Boolean(m[3])) return undefined;
  const [a, b = a] = v;
  const name = (side) => (m[1] === "inset" ? side : `${m[1]}-${side}${m[3] ?? ""}`);
  return m[2] === "inline"
    ? { [name("left")]: a, [name("right")]: b }
    : { [name("top")]: a, [name("bottom")]: b };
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

/** A copy of the rule with only `nodes`, behind @supports, as Lightning CSS merges a plain line
 * written before the modern one away. */
const fallback = (rule, nodes, postcss) =>
  rule.after(
    postcss.atRule({
      name: "supports",
      params: UNSUPPORTED,
      nodes: [rule.clone({ nodes: [] }).append(nodes)],
    }),
  );

/** The fallbacks one declaration needs: a vh twin, a plain alignment, physical sides. */
const declFallbacks = (d, postcss) => {
  // A vh twin before each dynamic viewport unit: an older browser drops the line it cannot read
  if (/\d[dsl]v[hw]\b/.test(d.value))
    d.cloneBefore({ value: d.value.replace(/(\d)[dsl]v([hw])\b/g, "$1v$2") });
  if (d.parent.type !== "rule") return;
  // `safe center` (Chrome 115) becomes a plain `center`, which differs only on overflow
  if (/^(un)?safe\s/.test(d.value))
    fallback(d.parent, [d.clone({ value: d.value.replace(/^(un)?safe\s+/, "") })], postcss);
  const sides = physical(d.prop, d.value);
  if (sides)
    fallback(
      d.parent,
      Object.entries(sides).map(([prop, value]) => d.clone({ prop, value })),
      postcss,
    );
};

/** @type {import("postcss").PluginCreator<void>} */
const plugin = () => ({
  postcssPlugin: "postcss-legacy-fallbacks",
  Once(root, { postcss }) {
    root.walkDecls((d) => declFallbacks(d, postcss));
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
