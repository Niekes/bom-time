import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = await vi.hoisted(async () => (await import("@/lib/db/test-db")).createDbMock());

vi.mock("@/lib/db/drizzle", () => ({ db: mocks.chain }));

const { listSavedPlaylists, removeSavedPlaylist, savePlaylist } = await import("./saved-playlists");

const ID = "PLOHoVaTp8R7dfrJW5pumS0iD_dhlXKv17";
const SNAPSHOT = { title: "KPop 2026", author: "Top Charts" };
const methods = () => mocks.calls.map((call) => call.method);
const whereOf = () =>
  new PgDialect().sqlToQuery(mocks.calls.find((c) => c.method === "where")?.args[0] as SQL);

beforeEach(() => {
  mocks.reset();
});

describe("Saved Playlists", () => {
  it("lists only the user's playlists, newest saved first", async () => {
    mocks.results.push([{ playlistId: ID, ...SNAPSHOT }]);

    expect(await listSavedPlaylists("u1")).toEqual([{ playlistId: ID, ...SNAPSHOT }]);
    expect(methods()).toEqual(["select", "from", "where", "orderBy", "limit"]);
    expect(whereOf()).toMatchObject({ params: ["u1"] });
  });

  it("saves the playlist with its title and owner, keeping its place when saved again", async () => {
    await savePlaylist("u1", ID, SNAPSHOT);

    expect(methods()).toEqual(["insert", "values", "onConflictDoNothing"]);
    expect(mocks.calls[1]?.args[0]).toEqual({ userId: "u1", playlistId: ID, ...SNAPSHOT });
  });

  it("removes the playlist from the user's collection only", async () => {
    await removeSavedPlaylist("u1", ID);

    expect(methods()).toEqual(["delete", "where"]);
    expect(whereOf()).toMatchObject({ params: ["u1", ID] });
  });
});
