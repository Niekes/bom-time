import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = await vi.hoisted(async () => (await import("@/lib/db/test-db")).createDbMock());

vi.mock("@/lib/db/drizzle", () => ({ db: mocks.chain }));

const { listUsers } = await import("./users");

const methods = () => mocks.calls.map((call) => call.method);

beforeEach(() => {
  mocks.reset();
});

describe("listUsers", () => {
  it("lists users ordered by email", async () => {
    mocks.results.push([{ id: "u1", email: "a@example.com" }]);

    expect(await listUsers()).toEqual([{ id: "u1", email: "a@example.com" }]);
    expect(methods()).toEqual(["select", "from", "orderBy"]);
  });
});
