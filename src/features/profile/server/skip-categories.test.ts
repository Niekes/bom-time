import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { describe, expect, it, vi } from "vite-plus/test";

const mocks = await vi.hoisted(async () => (await import("@/lib/db/test-db")).createDbMock());

vi.mock("@/lib/db/drizzle", () => ({ db: mocks.chain }));

const { setSkipCategories } = await import("./skip-categories");

describe("setSkipCategories", () => {
  it("stores the kinds on the user's own row", async () => {
    await setSkipCategories("u1", ["sponsor", "outro"]);

    expect(mocks.calls.map((call) => call.method)).toEqual(["update", "set", "where"]);
    expect(mocks.calls[1]?.args).toEqual([{ skipCategories: ["sponsor", "outro"] }]);
    expect(new PgDialect().sqlToQuery(mocks.calls[2]?.args[0] as SQL)).toMatchObject({
      params: ["u1"],
    });
  });
});
