import { getTableColumns } from "drizzle-orm";
import { getTableConfig, type PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vite-plus/test";

import * as schema from "./index";

const tables = Object.values(schema) as PgTable[];

describe("schema", () => {
  it("defines the Better Auth tables and Music's progress, subscriptions, Folders, Saved Videos and Saved Playlists", () => {
    expect(tables.map((table) => getTableConfig(table).name)).toEqual([
      "user",
      "session",
      "account",
      "verification",
      "rate_limit",
      "passkey",
      "progress",
      "subscription",
      "music_folder",
      "watch_later",
      "saved_playlist",
    ]);
  });

  it("points every foreign key at the user table, or a saved item's at its Folder", () => {
    const targets = tables.flatMap((table) =>
      getTableConfig(table).foreignKeys.map(
        (fk) => getTableConfig(fk.reference().foreignTable).name,
      ),
    );

    expect(targets).toEqual([
      ...Array<string>(5).fill("user"),
      // The Folder's owner, then its parent
      "user",
      "music_folder",
      // Saved Videos, then Saved Playlists: owner and Folder
      "user",
      "music_folder",
      "user",
      "music_folder",
    ]);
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
    const music = [
      schema.progress,
      schema.subscriptions,
      schema.folders,
      schema.savedVideos,
      schema.savedPlaylists,
    ];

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

    expect(stamps).toHaveLength(9);
    expect(stamps.every((stamp) => stamp instanceof Date)).toBe(true);
  });
});
