# Architecture

Bulletproof-react layering ([ADR 0003](adr/0003-bulletproof-feature-architecture.md)):
imports flow one way, **shared → features → app**. Four zones, declared
explicitly in `.fallowrc.json` (no preset).

| Zone         | Files                                             | May import from  |
| ------------ | ------------------------------------------------- | ---------------- |
| **app**      | `src/app/**`                                      | features, shared |
| **features** | `src/features/<name>/**`, one zone per feature    | shared           |
| **shared**   | `src/components/**`, `src/lib/**`, `src/const/**` | nothing          |
| **root**     | `src/proxy.ts`, `src/instrumentation.ts`          | shared           |

`autoDiscover` gives every folder under `src/features/` its own zone, so a
feature cannot import another feature. Code two features need moves to shared;
features are composed only in `app/`.

The shared zone is coarse, so a second, finer-grained assertion lives in the
executable diagram test at `src/lib/architecture/diagram.test.ts`, which splits
`shared` into `components`, `lib` and `const`. The diagram source of truth is
`docs/architecture.puml` (loaded via `adhereToDiagramInFile`); the mermaid below
is generated from it (`pumlToMermaid`, dashed edges are the forbidden complement),
and CI renders both the target and the actual dependency graph into the workflow
run summary (`pnpm arch:diagram`).

```mermaid
flowchart LR
  app
  features
  components
  lib
  const
  app --> features
  app --> components
  app --> lib
  app --> const
  features --> components
  features --> lib
  features --> const
  components --> lib
  components --> const
  lib --> const
  features -.->|forbidden| app
  components -.->|forbidden| app
  components -.->|forbidden| features
  lib -.->|forbidden| app
  lib -.->|forbidden| features
  lib -.->|forbidden| components
  const -.->|forbidden| app
  const -.->|forbidden| features
  const -.->|forbidden| components
  const -.->|forbidden| lib
```

Key consequences:

- `features/` → `app/` and `features/a` → `features/b` are **not** allowed.
- `shared` imports nothing from `features/` or `app/`.

- `app/` → `lib/`, `app/` → `components/` are allowed.
- `lib/` → `components/` is **not** allowed. Infrastructure must not depend on
  UI. Fallow cannot see this edge (both are in `shared`); the diagram test is
  the only gate for it.
- `const/` is a leaf: exports only, imports nothing from other zones.
- `src/proxy.ts` (route protection) and `src/instrumentation.ts` (server error
  logging) are root entry points that may import from `lib/` and `const/`.
  They sit directly under `src/`, so the diagram test does not cover them —
  Fallow's `root` zone does.

Check zones with `pnpm exec fallow list --boundaries`; check violations with
`pnpm exec fallow dead-code --boundary-violations`.

Fallow zones and the diagram test are two views of the same matrix, and
`docs/architecture.puml` is its single source of truth: edit the puml first,
then `src/lib/architecture/sync.test.ts` fails until `.fallowrc.json` and the
mermaid block above match it. Fallow is the cheap gate (`pnpm fallow:check`);
the diagram and sync tests run under `pnpm test`.

## Where new code goes

- Feature → `src/features/<name>/` (scaffold with `pnpm gen feature <name>`).
  Only these folders, each optional: `api/` (input contract, client requests
  and query hooks), `components/`, `hooks/`, `server/` (database queries,
  imported only by server code: route handlers, Server Components and other
  `server/` files), `types/`,
  `utils/`. No `index.ts` barrels; import files directly.
  `src/lib/architecture/features.test.ts` enforces both rules. A feature's
  main component is `components/<name>-panel.tsx`, which its page frames; a
  feature with several pages has one panel per page instead, named after the
  page (`music/components/watch-panel.tsx`).
- Page → `src/app/`, thin: it frames feature components (pages under
  `src/app/(shell)/dashboard/` and `src/app/(shell)/music/` require a session, see `src/proxy.ts`).
  Apart from route handlers and files under those two folders, no file in `src/app` may import
  `@/lib/db` or a feature's `server/` (`route-auth.test.ts`); a public page
  shows the user through `authClient.useSession()` instead
- API route → `src/app/api/`, thin: every handler starts with an auth check
  (`route-auth.test.ts`, which checks `route.*` files in every folder of
  `src/app`), then calls the feature's `server/`
- Shared UI component → `src/components/app-*.tsx` (scaffold with
  `pnpm gen component <name>`), built on Konsta UI (`konsta/react`, iOS theme)
  where it has the component, else on shadcn primitives in
  `src/components/ui/` (CLI-generated, never hand-edited;
  [ADR 0014](adr/0014-konsta-first-shadcn-fallback.md)). Only `app-*` files
  may import `konsta` or `src/components/ui/`, and nothing outside it may
  import `radix-ui`; lint enforces all three
- Code more than one feature needs → `src/lib/<area>.ts` or `src/lib/<area>/`
- Database schema → `src/lib/db/schema/` (drizzle-kit reads one schema for all
  features); shared queries such as `getUser` → `src/lib/db/queries.ts`
- Hooks that are not tied to a feature → `src/lib/hooks/`
- Constant → `src/const/`

## The profile example

One feature that crosses every zone, as a pattern to copy:

| Layer          | File                                                |
| -------------- | --------------------------------------------------- |
| Schema         | `src/lib/db/schema/auth.ts` (`user.locale`)         |
| Queries        | `src/features/profile/server/locale.ts`             |
| Input contract | `src/features/profile/api/locale-input.ts` (zod)    |
| Client hook    | `src/features/profile/api/use-set-preference.ts`    |
| Component      | `src/features/profile/components/profile-panel.tsx` |
| API route      | `src/app/api/profile/locale/route.ts`               |
| Page           | `src/app/(shell)/dashboard/profile/page.tsx`        |

`src/app/api/admin/users/route.ts` shows the admin-only variant (`withAdmin`);
`src/app/api/music/search/route.ts` the signed-in one (`withUser`).

## Languages

`src/lib/i18n/` holds the locales (`config.ts`), the messages and next-intl's
request config (`request.ts`, wired in `next.config.ts`), which picks the
locale from the `NEXT_LOCALE` cookie, else from `Accept-Language`.
`src/proxy.ts` keeps that cookie equal to the signed-in user's stored locale,
and the `theme` cookie equal to their Theme (`src/lib/theme.ts`, ADR 0017).
