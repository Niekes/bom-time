import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = await vi.hoisted(async () => (await import("@/lib/db/test-db")).createDbMock());

vi.mock("@/lib/db/drizzle", () => ({ db: mocks.chain }));

const { deleteProgress, getProgress, listProgress, saveProgress, withProgress } =
  await import("./progress");

const SNAPSHOT = {
  title: "Never Gonna Give You Up",
  author: "Rick Astley",
  authorId: "UCuAXFkgsw1L7xaCfnd5JJOw",
};
const methods = () => mocks.calls.map((call) => call.method);
// The filter a query ran with, as SQL and its values, so tests can see whose rows it touches
const whereOf = (call = mocks.calls.find((c) => c.method === "where")) =>
  new PgDialect().sqlToQuery(call?.args[0] as SQL);
const video = (videoId: string) => ({
  type: "video" as const,
  videoId,
  title: "x",
  author: "y",
  lengthSeconds: 1,
  published: 0,
  thumbnail: "t",
});

beforeEach(() => {
  mocks.reset();
});

describe("saveProgress", () => {
  it("upserts the user's row for the video and stamps it as last watched", async () => {
    await saveProgress("u1", "dQw4w9WgXcQ", { position: 61, duration: 212, ...SNAPSHOT });

    expect(methods()).toEqual(["insert", "values", "onConflictDoUpdate"]);
    expect(mocks.calls[1]?.args[0]).toEqual({
      userId: "u1",
      videoId: "dQw4w9WgXcQ",
      position: 61,
      duration: 212,
      ...SNAPSHOT,
      updatedAt: expect.any(Date) as unknown,
    });
    expect(mocks.calls[2]?.args[0]).toEqual({
      target: expect.any(Array) as unknown,
      set: { position: 61, duration: 212, ...SNAPSHOT, updatedAt: expect.any(Date) as unknown },
      setWhere: expect.anything() as unknown,
    });
  });

  it("stamps Progress kept Offline with its own time, never one ahead of now, and only over an older save", async () => {
    const at = Date.now() - 3_600_000;
    await saveProgress("u1", "dQw4w9WgXcQ", { position: 61, duration: 212, ...SNAPSHOT, at });
    await saveProgress("u1", "dQw4w9WgXcQ", {
      position: 61,
      duration: 212,
      ...SNAPSHOT,
      at: Date.now() + 3_600_000,
    });

    const [kept, ahead] = mocks.calls.filter((c) => c.method === "onConflictDoUpdate");
    const { set, setWhere } = (kept as (typeof mocks.calls)[number]).args[0] as {
      set: { updatedAt: Date };
      setWhere: SQL;
    };
    expect(set).not.toHaveProperty("at");
    expect(set.updatedAt).toEqual(new Date(at));
    expect(new PgDialect().sqlToQuery(setWhere)).toMatchObject({
      sql: expect.stringContaining('"updated_at" <') as unknown,
      params: [new Date(at).toISOString()],
    });
    const later = ((ahead as (typeof mocks.calls)[number]).args[0] as { set: { updatedAt: Date } })
      .set.updatedAt;
    expect(later.getTime()).toBeLessThanOrEqual(Date.now());
  });
});

describe("saveProgress: Watch Later", () => {
  it("takes a video watched to the end off the user's Watch Later", async () => {
    await saveProgress("u1", "dQw4w9WgXcQ", { position: 202, duration: 212, ...SNAPSHOT });

    expect(methods()).toEqual(["insert", "values", "onConflictDoUpdate", "delete", "where"]);
    expect(whereOf()).toMatchObject({ params: ["u1", "dQw4w9WgXcQ"] });
  });
});

describe("getProgress", () => {
  it("returns the saved position, or null", async () => {
    mocks.results.push([{ position: 61, duration: 212 }], []);

    expect(await getProgress("u1", "dQw4w9WgXcQ")).toEqual({ position: 61, duration: 212 });
    expect(await getProgress("u1", "dQw4w9WgXcQ")).toBeNull();
    expect(methods().slice(0, 3)).toEqual(["select", "from", "where"]);
    expect(whereOf()).toMatchObject({
      sql: '("progress"."user_id" = $1 and "progress"."video_id" = $2)',
      params: ["u1", "dQw4w9WgXcQ"],
    });
  });
});

describe("listProgress", () => {
  it("lists the user's entries newest first, without the user id or when they were made", async () => {
    const updatedAt = new Date("2026-12-01T10:00:00Z");
    const createdAt = new Date("2026-11-01T10:00:00Z");
    mocks.results.push([
      {
        userId: "u1",
        videoId: "dQw4w9WgXcQ",
        position: 61,
        duration: 212,
        ...SNAPSHOT,
        createdAt,
        updatedAt,
      },
    ]);

    expect(await listProgress("u1")).toEqual([
      {
        videoId: "dQw4w9WgXcQ",
        position: 61,
        duration: 212,
        ...SNAPSHOT,
        watchedAt: "2026-12-01T10:00:00.000Z",
      },
    ]);
    expect(methods()).toEqual(["select", "from", "where", "orderBy", "limit"]);
    expect(whereOf().params).toEqual(["u1"]);
    expect(new PgDialect().sqlToQuery(mocks.calls[3]?.args[0] as SQL).sql).toBe(
      '"progress"."updated_at" desc',
    );
  });
});

describe("deleteProgress", () => {
  it("deletes the one entry", async () => {
    await deleteProgress("u1", "dQw4w9WgXcQ");

    expect(methods()).toEqual(["delete", "where"]);
    expect(whereOf().params).toEqual(["u1", "dQw4w9WgXcQ"]);
  });
});

describe("withProgress", () => {
  it("adds the seen share to videos the user started", async () => {
    mocks.results.push([{ videoId: "aaaaaaaaaaa", position: 50, duration: 200 }]);
    const channel = {
      type: "channel" as const,
      channelId: "UC",
      name: "n",
      subCount: 1,
      thumbnail: null,
    };

    const items = [video("aaaaaaaaaaa"), video("bbbbbbbbbbb"), channel];

    expect(await withProgress("u1", { items, next: 2 })).toEqual({
      items: [{ ...video("aaaaaaaaaaa"), progress: 0.25 }, video("bbbbbbbbbbb"), channel],
      next: 2,
    });
    expect(whereOf().params).toEqual(["u1", "aaaaaaaaaaa", "bbbbbbbbbbb"]);
  });

  it("asks nothing without videos", async () => {
    expect(await withProgress("u1", { items: [], next: null })).toEqual({ items: [], next: null });
    expect(mocks.calls).toEqual([]);
  });
});
