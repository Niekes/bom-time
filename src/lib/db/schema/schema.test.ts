import { getTableColumns } from "drizzle-orm";
import { getTableConfig, type PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vite-plus/test";

import * as schema from "./index";

const tables = Object.values(schema) as PgTable[];

describe("schema", () => {
  it("defines the Better Auth tables, Music's progress, Favourites, Saved Playlists and Covers, and the weather call count", () => {
    expect(tables.map((table) => getTableConfig(table).name)).toEqual([
      "user",
      "session",
      "account",
      "verification",
      "rate_limit",
      "passkey",
      "progress",
      "watch_later",
      "saved_playlist",
      "cover",
      "weather_call",
    ]);
  });

  it("points every foreign key at the user table", () => {
    const targets = tables.flatMap((table) =>
      getTableConfig(table).foreignKeys.map(
        (fk) => getTableConfig(fk.reference().foreignTable).name,
      ),
    );

    expect(targets).toEqual(Array<string>(7).fill("user"));
  });

  it("skips every Skip Segment kind for a user who chose none yet", () => {
    expect(schema.users.skipCategories.default).toEqual([
      "sponsor",
      "selfpromo",
      "interaction",
      "intro",
      "outro",
    ]);
    expect(schema.users.skipCategories.notNull).toBe(true);
  });
});

describe("schema: timestamps", () => {
  it("gives every Music table created_at and updated_at", () => {
    const music = [schema.progress, schema.savedVideos, schema.savedPlaylists, schema.covers];

    for (const table of music) {
      const names = getTableConfig(table).columns.map((column) => column.name);
      expect(names).toEqual(expect.arrayContaining(["created_at", "updated_at"]));
    }
  });
  it("stamps updated_at with the current time on update", () => {
    const stamps = tables.flatMap((table) =>
      Object.values(getTableColumns(table)).flatMap((column) =>
        column.onUpdateFn ? [column.onUpdateFn()] : [],
      ),
    );

    expect(stamps).toHaveLength(8);
    expect(stamps.every((stamp) => stamp instanceof Date)).toBe(true);
  });
});
