import { defineConfig } from "vite-plus";

import {
  CLIPBOARD_MESSAGE,
  HARD_CODED_TEXT,
  HOUSE_CONTROLS,
  RESTRICTED_SYNTAX,
} from "./scripts/lint-plugin.mjs";

const SHADCN_MESSAGE = "Use app-* wrappers from @/components/app-*";
const SHADCN_IMPORT_BAN = { name: "@/components/ui", message: SHADCN_MESSAGE };
const SHADCN_PATTERN_BAN = { group: ["@/components/ui/*", "**/ui/*"], message: SHADCN_MESSAGE };
// Konsta first, shadcn as fallback, both only behind the app-* wrappers (docs/adr/0014)
const KONSTA_PATTERN_BAN = { group: ["konsta", "konsta/*"], message: SHADCN_MESSAGE };
const RADIX_IMPORT_BAN = {
  name: "radix-ui",
  message: "Add the primitive with `pnpm dlx shadcn add`, then wrap it in an app-* component",
};
// Every overlay is a native <dialog> behind AppSheet (docs/adr/0018)
const OVERLAY_MESSAGE = "Use AppSheet from @/components/app-sheet";
const OVERLAY_BANS = ["drawer", "dialog", "alert-dialog"].map((part) => ({
  name: `@base-ui/react/${part}`,
  message: OVERLAY_MESSAGE,
}));

// Client code reaches browser APIs through ahooks (`pnpm add ahooks` on first use) or house hooks
const viaHook = (hook: string) => `Use ${hook}`;
const HOOK_FOR_GLOBAL = {
  localStorage: "useLocalStorageState from ahooks",
  sessionStorage: "useSessionStorageState from ahooks",
  matchMedia: "a useMediaQuery house hook in src/lib/hooks/",
  addEventListener: "useEventListener from ahooks",
  setInterval: "useInterval from ahooks",
  IntersectionObserver: "useInViewport from ahooks",
  ResizeObserver: "useSize from ahooks",
};
const HOOK_GLOBAL_BANS = Object.entries(HOOK_FOR_GLOBAL).map(([name, hook]) => ({
  name,
  message: viaHook(hook),
}));
const HOOK_PROPERTY_BANS = [
  ...["window", "globalThis", "self"].flatMap((object) =>
    Object.entries(HOOK_FOR_GLOBAL).map(([property, hook]) => ({
      object,
      property,
      message: viaHook(hook),
    })),
  ),
  {
    object: "document",
    property: "addEventListener",
    message: viaHook("useEventListener from ahooks"),
  },
  { object: "navigator", property: "clipboard", message: CLIPBOARD_MESSAGE },
];

export default defineConfig({
  staged: {
    "*": "vp check --fix",
  },
  fmt: {},
  lint: {
    plugins: ["oxc", "typescript", "unicorn", "nextjs"],
    jsPlugins: [
      "@tanstack/eslint-plugin-query",
      {
        name: "vite-plus",
        specifier: "vite-plus/oxlint-plugin",
      },
      "./scripts/lint-plugin.mjs",
    ],
    categories: {
      correctness: "error",
    },
    options: {
      denyWarnings: true,
      reportUnusedDisableDirectives: "error",
      typeAware: true,
      typeCheck: true,
    },
    env: {
      builtin: true,
    },
    ignorePatterns: [
      ".next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
      ".agents/**",
      ".claude/skills/**",
      "src/components/ui/**",
      "src/lib/db/migrations/**",
    ],
    settings: {
      tailwindcss: {
        cssConfigPath: "./src/app/globals.css",
      },
    },
    rules: {
      "func-style": ["error", "expression", { allowArrowFunctions: true }],
      "prefer-arrow-callback": "error",
      "local/no-restricted-syntax": ["error", ...RESTRICTED_SYNTAX],
      "max-lines-per-function": ["error", { max: 60, skipBlankLines: true, skipComments: true }],
      "no-array-constructor": "error",
      "no-unused-expressions": "error",
      "no-unused-vars": "error",
      "vitest/require-to-throw-message": "error",
      "no-warning-comments": [
        "error",
        {
          terms: ["fallow-ignore", "oxlint-disable", "eslint-disable", "prettier-ignore"],
          location: "anywhere",
        },
      ],
      "@tanstack/query/exhaustive-deps": "error",
      "@tanstack/query/no-rest-destructuring": "error",
      "@tanstack/query/stable-query-client": "error",
      "@tanstack/query/no-unstable-deps": "error",
      "@tanstack/query/infinite-query-property-order": "error",
      "@tanstack/query/no-void-query-fn": "error",
      "@tanstack/query/mutation-property-order": "error",
      "nextjs/inline-script-id": "error",
      "nextjs/no-assign-module-variable": "error",
      "nextjs/no-document-import-in-page": "error",
      "nextjs/no-duplicate-head": "error",
      "nextjs/no-head-import-in-document": "error",
      "nextjs/no-script-component-in-head": "error",
      "typescript/no-duplicate-enum-values": "error",
      "typescript/no-empty-object-type": "error",
      "typescript/no-explicit-any": "error",
      "typescript/no-extra-non-null-assertion": "error",
      "typescript/no-misused-new": "error",
      "typescript/no-namespace": "error",
      "typescript/no-non-null-asserted-optional-chain": "error",
      "typescript/no-require-imports": "error",
      "typescript/no-this-alias": "error",
      "typescript/no-unnecessary-type-constraint": "error",
      "typescript/no-unsafe-declaration-merging": "error",
      "typescript/no-unsafe-function-type": "error",
      "typescript/no-wrapper-object-types": "error",
      "typescript/prefer-as-const": "error",
      "typescript/prefer-namespace-keyword": "error",
      "typescript/triple-slash-reference": "error",
      "vite-plus/prefer-vite-plus-imports": "error",
    },
    overrides: [
      {
        files: ["**/*.{js,jsx,mjs,ts,tsx,mts,cts}"],
        rules: {
          "react/display-name": "error",
          "react/jsx-key": "error",
          "react/jsx-no-comment-textnodes": "error",
          "react/jsx-no-duplicate-props": "error",
          "react/jsx-no-target-blank": "off",
          "react/jsx-no-undef": "error",
          "react/no-children-prop": "error",
          "react/no-danger-with-children": "error",
          "react/no-direct-mutation-state": "error",
          "react/no-find-dom-node": "error",
          "react/no-is-mounted": "error",
          "react/no-render-return-value": "error",
          "react/no-string-refs": "error",
          "react/no-unescaped-entities": "error",
          "react/no-unknown-property": "off",
          "react/no-unsafe": "off",
          "react/react-in-jsx-scope": "off",
          "react/require-render-return": "error",
          "import/no-anonymous-default-export": "error",
          "jsx-a11y/alt-text": [
            "error",
            {
              elements: ["img"],
              img: ["Image"],
            },
          ],
          "jsx-a11y/aria-props": "error",
          "jsx-a11y/aria-proptypes": "error",
          "jsx-a11y/aria-unsupported-elements": "error",
          "jsx-a11y/click-events-have-key-events": "error",
          "jsx-a11y/control-has-associated-label": "error",
          "jsx-a11y/label-has-associated-control": "error",
          "jsx-a11y/no-noninteractive-element-interactions": "error",
          "jsx-a11y/no-static-element-interactions": "error",
          "jsx-a11y/role-has-required-aria-props": "error",
          "jsx-a11y/role-supports-aria-props": "error",
          "nextjs/google-font-display": "error",
          "nextjs/google-font-preconnect": "error",
          "nextjs/next-script-for-ga": "error",
          "nextjs/no-async-client-component": "error",
          "nextjs/no-before-interactive-script-outside-document": "error",
          "nextjs/no-css-tags": "error",
          "nextjs/no-head-element": "error",
          "nextjs/no-html-link-for-pages": "error",
          "nextjs/no-img-element": "error",
          "nextjs/no-page-custom-font": "error",
          "nextjs/no-styled-jsx-in-document": "error",
          "nextjs/no-sync-scripts": "error",
          "nextjs/no-title-in-document-head": "error",
          "nextjs/no-typos": "error",
          "nextjs/no-unwanted-polyfillio": "error",
          "react/rules-of-hooks": "error",
          "react/exhaustive-deps": "error",
          "react/static-components": "error",
          "react/use-memo": "error",
          "react/preserve-manual-memoization": "error",
          "react/incompatible-library": "error",
          "react/immutability": "error",
          "react/globals": "error",
          "react/refs": "error",
          "react/set-state-in-effect": "error",
          "react/error-boundaries": "error",
          "react/purity": "error",
          "react/set-state-in-render": "error",
          "react/unsupported-syntax": "error",
        },
        plugins: ["react", "import", "jsx-a11y"],
        env: {
          node: true,
        },
      },
      {
        files: ["src/**/*.{ts,tsx}"],
        rules: {
          "no-restricted-globals": ["error", ...HOOK_GLOBAL_BANS],
          "no-restricted-properties": ["error", ...HOOK_PROPERTY_BANS],
        },
      },
      {
        // The house clipboard hook, the one place allowed to reach the clipboard
        files: ["src/lib/hooks/use-copy-to-clipboard.ts"],
        rules: {
          "no-restricted-properties": [
            "error",
            ...HOOK_PROPERTY_BANS.filter(({ property }) => property !== "clipboard"),
          ],
        },
      },
      {
        files: ["**/*.{ts,tsx,mts,cts}"],
        rules: {
          "constructor-super": "off",
          "getter-return": "off",
          "no-class-assign": "off",
          "no-const-assign": "off",
          "no-dupe-class-members": "off",
          "no-dupe-keys": "off",
          "no-func-assign": "off",
          "no-import-assign": "off",
          "no-new-native-nonconstructor": "off",
          "no-obj-calls": "off",
          "no-redeclare": "off",
          "no-setter-return": "off",
          "no-this-before-super": "off",
          "no-undef": "off",
          "no-unreachable": "off",
          "no-unsafe-negation": "off",
          "no-var": "error",
          "no-with": "off",
          "prefer-const": "error",
          "prefer-rest-params": "error",
          "prefer-spread": "error",
          "no-implied-eval": "off",
          "no-useless-constructor": "error",
          "no-throw-literal": "off",
          "prefer-promise-reject-errors": "off",
          "require-await": "off",
          "typescript/await-thenable": "error",
          "typescript/ban-ts-comment": [
            "error",
            {
              minimumDescriptionLength: 10,
            },
          ],
          "typescript/no-array-delete": "error",
          "typescript/no-base-to-string": "error",
          "typescript/no-confusing-void-expression": "error",
          "typescript/no-deprecated": "error",
          "typescript/no-duplicate-type-constituents": "error",
          "typescript/no-dynamic-delete": "error",
          "typescript/no-extraneous-class": "error",
          "typescript/no-floating-promises": "error",
          "typescript/no-for-in-array": "error",
          "typescript/no-generated-empty-object-type": "error",
          "typescript/no-implied-eval": "error",
          "typescript/no-invalid-void-type": "error",
          "typescript/no-meaningless-void-operator": "error",
          "typescript/no-misused-promises": "error",
          "typescript/no-misused-spread": "error",
          "typescript/no-mixed-enums": "error",
          "typescript/no-non-null-asserted-nullish-coalescing": "error",
          "typescript/no-non-null-assertion": "error",
          "typescript/no-redundant-type-constituents": "error",
          "typescript/no-unnecessary-boolean-literal-compare": "error",
          "typescript/no-unnecessary-condition": "error",
          "typescript/no-unnecessary-template-expression": "error",
          "typescript/no-unnecessary-type-arguments": "error",
          "typescript/no-unnecessary-type-assertion": "error",
          "typescript/no-unnecessary-type-conversion": "error",
          "typescript/no-unnecessary-type-parameters": "error",
          "typescript/no-unsafe-argument": "error",
          "typescript/no-unsafe-assignment": "error",
          "typescript/no-unsafe-call": "error",
          "typescript/no-unsafe-enum-comparison": "error",
          "typescript/no-unsafe-member-access": "error",
          "typescript/no-unsafe-return": "error",
          "typescript/no-unsafe-unary-minus": "error",
          "typescript/no-useless-default-assignment": "error",
          "typescript/only-throw-error": "error",
          "typescript/prefer-literal-enum-member": "error",
          "typescript/prefer-promise-reject-errors": "error",
          "typescript/prefer-reduce-type-parameter": "error",
          "typescript/prefer-return-this-type": "error",
          "typescript/related-getter-setter-pairs": "error",
          "typescript/require-await": "error",
          "typescript/restrict-plus-operands": [
            "error",
            {
              allowAny: false,
              allowBoolean: false,
              allowNullish: false,
              allowNumberAndString: false,
              allowRegExp: false,
            },
          ],
          "typescript/restrict-template-expressions": [
            "error",
            {
              allowAny: false,
              allowBoolean: false,
              allowNever: false,
              allowNullish: false,
              allowNumber: false,
              allowRegExp: false,
            },
          ],
          "typescript/return-await": ["error", "error-handling-correctness-only"],
          "typescript/unbound-method": "error",
          "typescript/unified-signatures": "error",
          "typescript/use-unknown-in-catch-callback-variable": "error",
        },
      },
      {
        files: ["**/*.ts", "**/*.tsx", "**/*.js", "**/*.jsx"],
        rules: {
          "tailwindcss/classnames-order": "error",
          "tailwindcss/enforces-canonical-classname": "error",
          "tailwindcss/enforces-negative-arbitrary-values": "error",
          "tailwindcss/enforces-shorthand": "error",
          "tailwindcss/important-modifier-suffix": "error",
          "tailwindcss/no-arbitrary-value": "off",
          "tailwindcss/no-contradicting-classname": "error",
          "tailwindcss/no-unnecessary-arbitrary-value": "error",
        },
        jsPlugins: ["eslint-plugin-tailwindcss"],
      },
      {
        files: ["**/*.{ts,tsx,mts,cts}"],
        rules: {
          // Flags any class Tailwind does not know, so only theme tokens and real utilities land
          "tailwindcss/no-custom-classname": "error",
          "simple-import-sort/imports": "error",
          "simple-import-sort/exports": "error",
          complexity: ["error", 25],
          "max-depth": ["error", 5],
          "no-unused-vars": [
            "error",
            {
              argsIgnorePattern: "^_",
              varsIgnorePattern: "^_",
            },
          ],
        },
        jsPlugins: ["eslint-plugin-tailwindcss", "eslint-plugin-simple-import-sort"],
      },
      // Overrides replace each other's options, so each block repeats the bans it keeps
      {
        files: ["src/**/*.{ts,tsx}"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              paths: [SHADCN_IMPORT_BAN, RADIX_IMPORT_BAN, ...OVERLAY_BANS],
              patterns: [SHADCN_PATTERN_BAN, KONSTA_PATTERN_BAN],
            },
          ],
        },
      },
      {
        files: ["src/app/**/*.{ts,tsx}"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              paths: [SHADCN_IMPORT_BAN, RADIX_IMPORT_BAN, ...OVERLAY_BANS],
              patterns: [
                SHADCN_PATTERN_BAN,
                KONSTA_PATTERN_BAN,
                {
                  group: ["./*", "../*", "..*/../*"],
                  message: "Use @/ alias imports instead of relative paths",
                },
              ],
            },
          ],
        },
      },
      {
        // The app-* wrappers are the only consumers of Konsta and the shadcn primitives
        files: ["src/components/app-*.tsx"],
        rules: {
          "no-restricted-imports": ["error", { paths: [RADIX_IMPORT_BAN, ...OVERLAY_BANS] }],
        },
      },
      {
        // Server code cannot use hooks
        files: ["src/lib/db/**", "src/app/api/**", "src/features/*/server/**"],
        rules: {
          "no-restricted-globals": "off",
          "no-restricted-properties": "off",
        },
      },
      {
        // App UI is translated (de, pt-BR): no hard-coded user-visible text in JSX
        files: ["src/**/*.tsx"],
        rules: {
          "local/no-restricted-syntax": ["error", ...RESTRICTED_SYNTAX, ...HARD_CODED_TEXT],
        },
      },
      {
        // Pages and features build forms from the app-* wrappers only (scripts/lint-plugin.mjs)
        files: ["src/app/**/*.tsx", "src/features/**/*.tsx"],
        rules: {
          "local/no-restricted-syntax": [
            "error",
            ...RESTRICTED_SYNTAX,
            ...HARD_CODED_TEXT,
            ...HOUSE_CONTROLS,
          ],
        },
      },
      {
        files: ["**/*.test.ts", "**/*.test.tsx"],
        rules: {
          // Tests may stub components with literal text; repeats the bans the block above extends
          "local/no-restricted-syntax": ["error", ...RESTRICTED_SYNTAX],
          "vitest/expect-expect": "error",
          "vitest/no-identical-title": "error",
          "vitest/no-commented-out-tests": "error",
          "vitest/valid-title": "error",
          "vitest/valid-expect": "error",
          "vitest/valid-describe-callback": "error",
          "vitest/require-local-test-context-for-concurrent-snapshots": "error",
          "vitest/require-mock-type-parameters": "error",
          "vitest/no-import-node-test": "error",
        },
        plugins: ["vitest"],
      },
      {
        files: ["*.json", "**/*.json", "*.json5", "**/*.json5", "*.jsonc", "**/*.jsonc"],
        rules: {
          "no-unused-expressions": "off",
          "no-unused-vars": "off",
        },
      },
    ],
  },
});
