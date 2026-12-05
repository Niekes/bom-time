import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = await vi.hoisted(async () => (await import("@/lib/db/test-db")).createDbMock());

vi.mock("@/lib/db/drizzle", () => ({ db: mocks.chain }));

const { addToWatchLater, listUnwatched, listWatchLater, removeFromWatchLater } =
  await import("./watch-later");

const ID = "dQw4w9WgXcQ";
const SNAPSHOT = {
  title: "Never Gonna Give You Up",
  author: "Rick Astley",
  authorId: "UCuAXFkgsw1L7xaCfnd5JJOw",
  lengthSeconds: 212,
};
const methods = () => mocks.calls.map((call) => call.method);
const whereOf = () =>
  new PgDialect().sqlToQuery(mocks.calls.find((c) => c.method === "where")?.args[0] as SQL);

beforeEach(() => {
  mocks.reset();
});

describe("Watch Later", () => {
  it("lists only the user's videos, newest saved first", async () => {
    mocks.results.push([{ videoId: ID, ...SNAPSHOT }]);

    expect(await listWatchLater("u1")).toEqual([{ videoId: ID, ...SNAPSHOT }]);
    expect(methods()).toEqual(["select", "from", "where", "orderBy", "limit"]);
    expect(whereOf()).toMatchObject({ params: ["u1"] });
  });

  it("saves the video with its snapshot, keeping its place when saved again", async () => {
    await addToWatchLater("u1", ID, SNAPSHOT);

    expect(methods()).toEqual(["insert", "values", "onConflictDoNothing"]);
    expect(mocks.calls[1]?.args[0]).toEqual({ userId: "u1", videoId: ID, ...SNAPSHOT });
  });

  it("removes the video from the user's list only", async () => {
    await removeFromWatchLater("u1", ID);

    expect(methods()).toEqual(["delete", "where"]);
    expect(whereOf()).toMatchObject({ params: ["u1", ID] });
  });
});

describe("Watch Later: unwatched", () => {
  it("leaves out the videos the user watched to 95% or more", async () => {
    mocks.results.push(
      [
        { videoId: ID, ...SNAPSHOT },
        { videoId: "watched0000", ...SNAPSHOT },
        { videoId: "started0000", ...SNAPSHOT },
      ],
      [
        { videoId: "watched0000", position: 210, duration: 212 },
        { videoId: "started0000", position: 20, duration: 212 },
      ],
    );

    expect((await listUnwatched("u1")).map((entry) => entry.videoId)).toEqual([ID, "started0000"]);
  });

  it("asks nothing more for an empty list", async () => {
    mocks.results.push([]);

    expect(await listUnwatched("u1")).toEqual([]);
    expect(methods()).toEqual(["select", "from", "where", "orderBy", "limit"]);
  });
});
