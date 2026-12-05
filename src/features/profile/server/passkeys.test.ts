import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = await vi.hoisted(async () => (await import("@/lib/db/test-db")).createDbMock());

vi.mock("@/lib/db/drizzle", () => ({
  db: { transaction: (run: (tx: unknown) => unknown) => run(mocks.chain) },
}));

const { deletePasskey } = await import("./passkeys");

beforeEach(() => {
  mocks.reset();
});

describe("deletePasskey", () => {
  it("locks the user, then deletes the passkey while another one is left", async () => {
    mocks.results.push(undefined, 2, [{ id: "pk1" }]);

    expect(await deletePasskey("u1", "pk1")).toEqual({ ok: true });
    expect(mocks.calls.map((call) => call.method)).toEqual([
      "select",
      "from",
      "where",
      "for",
      "$count",
      "delete",
      "where",
      "returning",
    ]);
    expect(mocks.calls[3]?.args).toEqual(["update"]);
  });

  it("keeps the user's last passkey", async () => {
    mocks.results.push(undefined, 1);

    expect(await deletePasskey("u1", "pk1")).toEqual({ ok: false, reason: "last" });
    expect(mocks.calls.some((call) => call.method === "delete")).toBe(false);
  });

  it("reports a passkey that is not the user's", async () => {
    mocks.results.push(undefined, 2, []);

    expect(await deletePasskey("u1", "pk9")).toEqual({ ok: false, reason: "missing" });
  });
});
