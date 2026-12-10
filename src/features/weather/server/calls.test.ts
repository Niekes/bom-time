import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = await vi.hoisted(async () => (await import("@/lib/db/test-db")).createDbMock());

vi.mock("@/lib/db/drizzle", () => ({ db: mocks.chain }));

const { takeCall } = await import("./calls");

const conflict = () =>
  mocks.calls.find((call) => call.method === "onConflictDoUpdate")?.args[0] as {
    setWhere: SQL;
  };

beforeEach(() => {
  mocks.reset();
});

// The statement's behaviour (a cap a day, a new day starts at one, no race) was checked once
// against Postgres; these pin what reaches it
describe("takeCall", () => {
  it("counts a call while today's calls last", async () => {
    mocks.results.push([{ count: 2 }]);

    expect(await takeCall("u1", "openweather", new Date("2026-12-07T10:00:00Z"))).toBe(true);
    expect(mocks.calls.find((call) => call.method === "values")?.args[0]).toEqual({
      userId: "u1",
      service: "openweather",
      day: "2026-12-07",
      count: 1,
    });
    expect(new PgDialect().sqlToQuery(conflict().setWhere).params).toEqual(["2026-12-07", 150]);
  });

  it("refuses once today's calls are used up", async () => {
    mocks.results.push([]);

    expect(await takeCall("u1", "openmeteo")).toBe(false);
  });

  it("counts by the day in Berlin, not the server's", async () => {
    mocks.results.push([{ count: 1 }]);

    await takeCall("u1", "openweather", new Date("2026-12-07T23:30:00Z"));

    expect(mocks.calls.find((call) => call.method === "values")?.args[0]).toMatchObject({
      day: "2026-12-08",
    });
  });
});
