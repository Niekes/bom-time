import path from "node:path";

import { describe, expect, it } from "vite-plus/test";

// The hard-coded-text ban (scripts/lint-plugin.mjs) holds only while vite.config.ts wires it
// to the app's components; pinned here so dropping or narrowing it fails the tests.
type Override = { files: string[]; rules?: Record<string, [string, ...{ selector: string }[]]> };

const TEXT_SELECTORS = [
  "JSXText[value=/\\p{L}/u]",
  "JSXExpressionContainer > Literal[value=/\\p{L}/u]",
  ":matches(JSXElement, JSXFragment) > JSXExpressionContainer > :matches(ConditionalExpression, LogicalExpression) > Literal[value=/\\p{L}/u]",
  "JSXExpressionContainer > TemplateLiteral > TemplateElement[value.raw=/\\p{L}/u]",
  "JSXAttribute[name.name=/^(alt|title|label|placeholder|aria-(label|description|roledescription|valuetext|placeholder))$/] > Literal[value=/\\p{L}/u]",
];

describe("hard-coded text lint rule", () => {
  it("applies to every component under src/", async () => {
    // a runtime path, so this test does not import the root config across a zone boundary
    const { default: config } = (await import(
      path.join(path.resolve(__dirname, "../../.."), "vite.config.ts")
    )) as { default: { lint: { overrides: Override[] } } };
    const override = config.lint.overrides.find((o) => o.files.join() === "src/**/*.tsx");
    const [, ...entries] = override?.rules?.["local/no-restricted-syntax"] ?? ["off"];

    expect(entries.map((entry) => entry.selector)).toEqual(expect.arrayContaining(TEXT_SELECTORS));
  });
});
