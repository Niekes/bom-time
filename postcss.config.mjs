import { fileURLToPath } from "node:url";

const config = {
  plugins: {
    "@tailwindcss/postcss": {},
    // The photo frame runs Chromium 90, which drops every @layer block (Chrome 99+), so all of
    // Tailwind's base and utilities. Flattening keeps the layer order through specificity instead.
    // Colours need nothing here: Next's Lightning CSS already writes hex fallbacks for lab/color-mix
    "@csstools/postcss-cascade-layers": {},
    // What Lightning CSS cannot lower for package.json's browserslist (Chrome 90): translate/scale/
    // rotate, dvh and safe alignment (docs/adr/0037)
    [fileURLToPath(new URL("scripts/postcss-legacy-fallbacks.mjs", import.meta.url))]: {},
  },
};

export default config;
