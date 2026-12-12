# Conventions

- **Path alias**: `@/*` → `./src/*`. Pages and routes import only through it.
- **Auth**: Better Auth (`src/lib/auth.ts`, client in `src/lib/auth-client.ts`),
  passkeys plus the admin plugin (roles `member` and `admin`). Sign-up
  is a first passkey registration, open only with `SIGNUP_ENABLED=true`; its
  server hooks live in `src/lib/auth/sign-up.ts` ([ADR 0007](adr/0007-passkey-only-auth.md)).
  Email Sign-in mails a code to `@niekes.com` addresses only, set up in
  `src/lib/auth/email-sign-in.ts` ([ADR 0035](adr/0035-email-sign-in-next-to-passkeys.md)).
  `getUser()` from `src/lib/db/queries.ts` resolves the session on the server.
  Route handlers wrap themselves in `withUser` (signed in) or `withAdmin`
  (admins) from `src/lib/auth/middleware.ts`, or open with
  `const user = await getUser(); if (!user) return ...`. Prefer the wrappers:
  each direct `getUser` import adds to `queries.ts`'s fan-in, which Fallow caps. Page protection lives
  in `src/proxy.ts`.
- **Validation**: request bodies go through a zod schema and `parseBody`. The
  schema lives in the feature's `api/`, so client and server share it.
- **Errors** ([ADR 0004](adr/0004-typed-errors-without-effect.md)): return
  errors the caller should handle as a union
  (`{ ok: true, … } | { ok: false, … }`, like `parseBody`); throw the
  unexpected ones and let them propagate. API errors have the body
  `{ error: string, issues?: string[] }`, which `fetchJson` turns into a thrown
  `Error` with the HTTP `status`. A 401 is handled once in `src/app/providers.tsx`
  (refresh, so `src/proxy.ts` sends the user to sign-in); don't handle it per
  component. Server errors are logged once in `src/instrumentation.ts`, and
  `src/app/error.tsx` and `global-error.tsx` render them. Don't wrap routes in
  try/catch.
- **Data mutations**: API route → TanStack Query `useMutation` →
  `queryClient.invalidateQueries({ queryKey })` on success; when the change
  shows in Server Components instead (the locale, the Skip categories),
  `router.refresh()`. Always: the browser keeps server pages for five minutes
  for going back (`staleTimes` in `next.config.ts`), and only the refresh
  drops them.
- **Asking and telling**: an action that removes something the user kept
  (a Favourite, a saved Playlist, a history entry, a Local Copy, a Passkey)
  asks first with `AppConfirm` (Konsta's Dialog), its
  button red. Keeping a whole list as Local Copies asks too, its button in
  the primary colour (`destructive={false}`): it fills the phone. Once a
  removal or a creation (Favourite, saved Playlist, Passkey, a whole list
  kept as Local Copies) has worked, a toast says so in a short
  sentence (`toast.*` messages), and says when a button's action failed.
  It slides down from the top, over the navbar.
  `toastWhen(promise, done, failed)` from `src/lib/toast.ts` shows it in
  `AppToast` (Konsta's Toast, once in `AppRoot` and once inside `AppSheet`,
  whose modal hides the page's); `showToast(text)` when there is no promise.
  Pass `toastWhen` the promise
  (`mutateAsync`), never `mutate`'s per-call callbacks: those are dropped
  once the page that called them is gone. Settings (Theme, language, skip
  categories) get no toast, and a form's error stays at the form. Music tests
  import `AppToast` and `stubDialog` through `src/features/music/utils/test-overlays.ts`,
  for the same fan-in reason as their own `IntlWrapper`.
- **Query keys**: the first query adds a `queryKeys` store in
  `src/lib/query-keys.ts` (`@lukemorales/query-key-factory`); define and
  consume every key through it. Never write key arrays by hand.
- **Text**: every user-visible string is a message in `src/lib/i18n/messages/`
  (`de.ts` first, then `pt.ts`), rendered with `useTranslations()` or, in an
  async Server Component, `getTranslations()`. Lint bans letters in JSX text,
  in string children (also inside `?:`, `&&`, `??`) and in `alt`, `title`,
  `label`, `placeholder` and the text-bearing `aria-*` literals. String props
  of other names are not checked, so pass them through `t()` by hand.
  Component tests render with `IntlWrapper` from `src/lib/i18n/test-intl.tsx`
  (music and weather have their own copies, so the shared one stays under Fallow's fan-in limit);
  server component tests mock `getTranslations` with `germanTranslations` from
  `src/lib/i18n/test-translations.ts`.
- **Server Components** import queries from the feature's `server/` (or
  `src/lib/db/queries.ts` for shared ones) directly.
- **Client Components** use the feature's hooks from `api/` or `hooks/`, and
  shared hooks from `src/lib/hooks/`.
- **Browser APIs** (storage, `matchMedia`, window/document listeners,
  `setInterval`, clipboard, observers) go through
  [ahooks](https://ahooks.js.org) (`pnpm add ahooks` on first use) or a house
  hook in `src/lib/hooks/`. Lint bans the raw calls in `src/`; server code
  (`src/lib/db/`, `src/app/api/`, `src/features/*/server/`) is exempt.
- **CSRF / trusted origins**: configure via Better Auth, not hand-rolled checks.
- **Environment**: every variable is declared in the zod schema in
  `src/lib/env.ts` and in `.env.example`; read `env`, never `process.env`.
  Exceptions: `NODE_ENV` (set by Next.js, read as in `env.ts`), `NEXT_DEPLOYMENT_ID`
  (set by `pnpm build`, read in the root layout, `/api/version`, the Profile page, which shows it, and the shell layout, which registers the service worker; [ADR 0008](adr/0008-updates-without-a-service-worker.md), [ADR 0012](adr/0012-offline-plays-local-copies.md)), and scripts in
  `scripts/` that the app never runs, which validate their own variables.
- **Import ordering**: enforced by `simple-import-sort`. `vp check --fix` fixes it.
- **Function style**: `const` arrow functions only, never `function`
  declarations. Pages and layouts export at the bottom:
  `const Page = () => {...}; export default Page;`.
- **No enums**: a union of string literals or an `as const` object.
- **Tests**: colocate `*.test.ts(x)` next to the code. Component tests start
  with `// @vitest-environment jsdom`. See [quality.md](quality.md).
- **Icons** ([ADR 0023](adr/0023-lucide-for-every-icon.md)): import them from
  `lucide-react`; lint fails on a raw `<svg>`. The one exception is the mark of
  the **Playing** **Song**, lucide-animated's audio lines: use `AppPlayingIcon`.
- **Pointer cursor**: set once in `src/app/globals.css` for real buttons. Make
  clickable things real `<a>`/`<button>`; lint bans `onClick` on
  non-interactive elements.
- **Known shortcuts**: a shortcut with a known limit gets a one-line
  `// shortcut: <the limit>, <when to upgrade>` comment. `/ponytail-debt`
  lists them all.
