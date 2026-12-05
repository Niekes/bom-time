import { describe, expect, it, vi } from "vite-plus/test";

const mocks = await vi.hoisted(async () => (await import("@/lib/db/test-db")).createDbMock());

vi.mock("@/lib/db/drizzle", () => ({ db: mocks.chain }));

const { setUserLocale } = await import("./locale");

describe("setUserLocale", () => {
  it("stores the locale on the user's row", async () => {
    await setUserLocale("u1", "pt-PT");

    expect(mocks.calls.map((call) => call.method)).toEqual(["update", "set", "where"]);
    expect(mocks.calls[1]?.args).toEqual([{ locale: "pt-PT" }]);
  });
});
