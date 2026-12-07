import { describe, expect, it, vi } from "vite-plus/test";

const mocks = await vi.hoisted(async () => (await import("@/lib/db/test-db")).createDbMock());

vi.mock("@/lib/db/drizzle", () => ({ db: mocks.chain }));

const { setUserTheme } = await import("./theme");

describe("setUserTheme", () => {
  it("stores the theme on the user's row", async () => {
    await setUserTheme("u1", "dark");

    expect(mocks.calls.map((call) => call.method)).toEqual(["update", "set", "where"]);
    expect(mocks.calls[1]?.args).toEqual([{ theme: "dark" }]);
  });
});
