import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = await vi.hoisted(async () => (await import("@/lib/db/test-db")).createDbMock());

vi.mock("@/lib/db/drizzle", () => ({ db: mocks.chain }));

const { listSubscriptions, subscribe, unsubscribe } = await import("./subscriptions");

const ID = "UCuAXFkgsw1L7xaCfnd5JJOw";
const CHANNEL = { name: "Rick Astley", thumbnail: "/api/music/stream/ggpht/abc=s176-c-k" };
const methods = () => mocks.calls.map((call) => call.method);
const whereOf = () =>
  new PgDialect().sqlToQuery(mocks.calls.find((c) => c.method === "where")?.args[0] as SQL);

beforeEach(() => {
  mocks.reset();
});

describe("subscriptions", () => {
  it("lists only the user's channels", async () => {
    mocks.results.push([{ channelId: ID, ...CHANNEL }]);

    expect(await listSubscriptions("u1")).toEqual([{ channelId: ID, ...CHANNEL }]);
    expect(methods()).toEqual(["select", "from", "where", "orderBy"]);
    expect(whereOf()).toMatchObject({ params: ["u1"] });
  });

  it("subscribes the user, refreshing name and avatar on a repeat", async () => {
    await subscribe("u1", ID, CHANNEL);

    expect(methods()).toEqual(["insert", "values", "onConflictDoUpdate"]);
    expect(mocks.calls[1]?.args[0]).toEqual({ userId: "u1", channelId: ID, ...CHANNEL });
    expect(mocks.calls[2]?.args[0]).toMatchObject({
      set: { ...CHANNEL, updatedAt: expect.any(Date) as unknown },
    });
  });

  it("unsubscribes only the user", async () => {
    await unsubscribe("u1", ID);

    expect(methods()).toEqual(["delete", "where"]);
    expect(whereOf()).toMatchObject({ params: ["u1", ID] });
  });
});
