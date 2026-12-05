<h1 align="center">Bom Time</h1>

<p align="center">
  <strong>A private app for two, in German and Brazilian Portuguese.</strong>
</p>

<p align="center">
  <a href="https://github.com/Niekes/bom-time/actions/workflows/ci.yml"><img src="https://github.com/Niekes/bom-time/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <img src=".github/badges/coverage.svg" alt="Coverage">
  <img src=".github/badges/fallow-health.svg" alt="Fallow health">
  <img src=".github/badges/security-accepted.svg" alt="Accepted security risks">
</p>

Bom Time is a small, installable web app for its owner and their wife. Today it
does three things: sign in with a passkey, greet you by name in your language,
and let you switch that language (German or Brazilian Portuguese) and manage
your passkeys on your profile. Each person's language is stored with their
account, so it follows them to every device. Sign-up is closed unless
`SIGNUP_ENABLED=true`; the first person to sign up becomes the admin.

**Stack**: Next.js 16 (App Router) · React 19 · TypeScript (strict) ·
next-intl · Tailwind 4 + shadcn · TanStack Query · zod · Drizzle + Postgres ·
Better Auth (passkeys, admin role) · Vite+ (Oxlint, Oxfmt, Vitest) ·
Fallow. It started from
[next-js-ai-template](https://github.com/Niekes/next-js-ai-template) and keeps
its architecture, guardrails and conventions.

## Quick start

```bash
make setup    # install, create .env with a secret, start Postgres, migrate
```

Set `SIGNUP_ENABLED=true` in `.env` until both of you have signed up, then:

```bash
make start    # Postgres + dev server; Ctrl+C stops the server
make stop     # stop Postgres and Invidious (data is kept)
make          # list every target (test, lint, verify, db-studio, db-reset …)
```

Without `make` (e.g. on Windows):

```bash
pnpm install
docker compose up -d --wait          # Postgres on :54322
cp .env.example .env                 # set BETTER_AUTH_SECRET (openssl rand -base64 32)
pnpm db:migrate
pnpm dev
```

Music needs an Invidious: `make invidious` (or `docker compose --profile invidious up -d --wait`)
starts one with its companion on `127.0.0.1:3100`, which `.env.example` already points at.

Open <http://localhost:3000/sign-up> and sign up with a passkey (Chrome
DevTools' WebAuthn panel can emulate one if you need it). On a
phone, "Add to Home Screen" installs it as an app (there is no offline mode).

## Languages

German (`de`) is the source language and Brazilian Portuguese (`pt-BR`) the
second; URLs carry no language prefix. Messages are TypeScript files in
`src/lib/i18n/messages/`: `pt.ts` is typed from `de.ts`, so a missing or extra
key fails `pnpm typecheck`, and so does a mistyped `t("…")` key. A lint rule
fails on hard-coded text in JSX. Before sign-in the browser's
`Accept-Language` picks the language; after sign-in the account's choice wins
([ADR 0005](docs/adr/0005-locale-per-user.md)).

## What keeps the code in shape

| Guardrail          | Tool                                                        | Fails when                                                                 |
| ------------------ | ----------------------------------------------------------- | -------------------------------------------------------------------------- |
| Architecture zones | Fallow boundaries + ArchUnit diagram test                   | an import crosses a forbidden edge (`docs/architecture.puml`)              |
| Types              | `tsc` strict + `noUncheckedIndexedAccess` and friends       | any type error                                                             |
| Lint               | Oxlint, type-aware, every rule an error, no warnings        | unsafe `any`, floating promises, a11y, raw browser APIs, enums …           |
| Coverage           | Vitest, 100 % on every metric                               | any uncovered line or branch                                               |
| Dead code & clones | Fallow                                                      | an unused export, file or dependency, any duplicated block                 |
| Health             | Fallow health score, ratchet only goes up                   | complexity or CRAP above threshold, score below the floor                  |
| Security           | `fallow security` + `security-accepted.json`                | a new risky sink without a human-approved reason                           |
| Auth on API routes | `route-auth.test.ts`                                        | a handler without `withAdmin*` or an opening `getUser()` check             |
| Gate integrity     | `coverage-gate`, `security-wiring`, `lint-directives` tests | a threshold, ignore list or hook is weakened, or a disable comment appears |
| Agent permissions  | `.claude/settings.json` + `scripts/agent-guard.ts` hook     | an agent's edit tool or shell command touches a protected or gate file     |
| CI & supply chain  | SHA-pinned actions, zizmor, `pnpm audit`, pnpm trust policy | an unpinned action, a workflow flaw, a high advisory, a trust downgrade    |
| Gate ownership     | `.github/CODEOWNERS` (pinned by `security-wiring` test)     | a pull request changes a gate file without a human approval                |

All of it runs in one command, `pnpm verify`, which is also what CI runs
(CI adds the network-bound `pnpm audit` and zizmor).
Husky runs the fast part on commit and push.

## Recurring maintenance

Some checks are too broad or too slow for every commit. Dependabot runs on
its own; the rest are skills or scripts a human starts on a fixed rhythm.

| What                                                              | Triggered by | Rhythm                       |
| ----------------------------------------------------------------- | ------------ | ---------------------------- |
| Dependabot (npm, GitHub Actions, Docker, Compose)                 | automatic    | weekly, 7-day cooldown       |
| `/security-audit` — full security review                          | a human      | monthly and before a release |
| `/ponytail-audit` — bugs, load, untested risk, what to delete     | a human      | monthly                      |
| `/ponytail-debt` — ledger of every `shortcut:` comment            | a human      | monthly                      |
| `pnpm fallow:full` — dead code, clones and health across the repo | a human      | monthly                      |

To run the human-triggered ones unattended, schedule them as Claude Code
routines with `/schedule`.

## For AI agents

- [AGENTS.md](AGENTS.md) (also loaded as `CLAUDE.md`) — commands, layout, protected paths
- [docs/](docs/) — architecture, conventions, database, quality gates, workflow
- [GLOSSARY.md](GLOSSARY.md) and [docs/adr/](docs/adr/) — domain language and decisions
- `.agents/skills/` — vendored skills (grilling, spec, tickets, implement, domain modeling, TDD, review, Fallow, security audit, ponytail, Chrome's [Modern Web Guidance](https://developer.chrome.com/docs/modern-web-guidance/get-started)); the flow is in [docs/workflow.md](docs/workflow.md#flow)
- `pnpm gen component <name>` / `pnpm gen feature <name>` — scaffold convention-correct code with a test

## How work flows

Every change in this repo goes through the same skills, from idea to pull
request. Details are in [docs/workflow.md](docs/workflow.md#flow).

```mermaid
flowchart TD
    idea([Idea]) --> grill["/grill-with-docs<br/>interview, GLOSSARY.md, ADRs"]
    grill --> size{Fits one session?}
    size -- yes --> impl
    size -- no --> spec["/to-spec<br/>spec issue"]
    spec --> tickets["/to-tickets<br/>vertical-slice issues"]
    tickets --> clear["/clear<br/>fresh context per ticket"]
    clear --> impl["/implement<br/>/tdd, /code-review, pnpm verify, commit"]
    impl --> more{More unblocked tickets?}
    more -- yes --> clear
    more -- no --> pr([Pull request])
```

## Deploy

`docker-compose.prod.yml` is the whole production stack, deployed on Dokploy as
one Compose service with its Compose path set to `docker-compose.prod.yml`
(the default `docker-compose.yml` is the local dev database): the app, its Postgres, a one-shot `migrate`,
and Invidious with its companion and its own Postgres. Give only `app` a domain (port 3000);
no service publishes a port, so Invidious stays internal ([ADR 0006](docs/adr/0006-invidious-behind-app-stream-proxy.md)).
To create the accounts, deploy once with `SIGNUP_ENABLED=true`, both sign up at `/sign-up`,
then redeploy without it ([ADR 0007](docs/adr/0007-passkey-only-auth.md)).

Set these in Dokploy's environment:

| Variable                                         | Value                                                      |
| ------------------------------------------------ | ---------------------------------------------------------- |
| `BETTER_AUTH_SECRET`                             | `openssl rand -base64 32`                                  |
| `BETTER_AUTH_URL`                                | the app's public URL                                       |
| `APP_DB_PASSWORD`, `INVIDIOUS_DB_PASSWORD`       | `openssl rand -hex 24` (hex: they go into a URL and YAML)  |
| `INVIDIOUS_COMPANION_KEY`                        | exactly 16 letters or digits: `openssl rand -hex 8`        |
| `INVIDIOUS_HMAC_KEY`                             | `openssl rand -hex 20`                                     |
| `SIGNUP_ENABLED`                                 | `true` for the first deploy only (see above)               |
| `SPONSORBLOCK_URL`, `TRUSTED_PROXIES` (optional) | see `.env.example`                                         |
| `COMPANION_PROXY` (optional)                     | a proxy URL for YouTube requests, if YouTube blocks the IP |

Invidious and the companion are pinned to dated image tags from quay.io; when
YouTube breaks playback, bump both in `docker-compose.prod.yml` and `docker-compose.yml`, and redeploy.

Dokploy's Traefik sets `X-Forwarded-For`. Elsewhere, run it behind a reverse proxy that sets it (nginx:
`proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`), and keep port
3000 unreachable from outside. Sign-in is rate-limited per client IP, read from
that header: a client that reaches the server directly can forge it, and
without the header every user shares one limit. If more proxies sit in front of
that one (a CDN in front of nginx), set `TRUSTED_PROXIES` to their addresses,
comma-separated IPs or CIDR ranges such as the CDN's published ranges.

## License

[MIT](LICENSE)
