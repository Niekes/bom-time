# 0026 — Recipes in both languages, seeded from the repo

- Status: accepted
- Date: 2026-12-11

## Context

The household's **Recipes** move into Bom Time, read by a German and a
Brazilian Portuguese speaker. ADR 0005 translates only the app's own text,
never what users write. The first iteration only shows recipes; nobody edits
them in the app yet.

## Decision

- A **Recipe** is the one kind of user content with two versions, German and
  Portuguese, each with its own title, **Ingredients** and **Preparation**. It
  is shown in the reader's **Language**; a missing version falls back to the
  other, with a note saying so.
- Recipes belong to the household, not to a **User**: one table, no owner column.
- **Ingredients** are lines of text, not amount, unit and name.
- Until recipes can be edited in the app, a file in the repo is their source:
  every deploy upserts it into the table after the migrations, keyed by a
  fixed slug. Once editing exists, the seed goes and the database is the source.

## Considered Options

- **One language per recipe** (ADR 0005 as is): one of the two readers would
  read every recipe in their second language.
- **Recipes as files only, no table**: no schema now, but everything moves
  once recipes are edited in the app.
- **Recipes as INSERTs in a Drizzle migration**: every fix to a text would be a
  new migration.
- **Structured ingredients**: only pays for scaling portions or a shopping
  list, which nobody asked for.
