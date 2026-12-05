import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = await vi.hoisted(async () => (await import("../src/lib/db/test-db")).createDbMock());
const { createUser } = vi.hoisted(() => ({
  createUser: vi.fn<(input: { body: Record<string, string> }) => Promise<unknown>>(),
}));
vi.mock("../src/lib/db/drizzle", () => ({ db: mocks.chain }));
vi.mock("../src/lib/auth", () => ({ auth: { api: { createUser } } }));

const { seed, seedAccounts } = await import("./seed");

const VARS = {
  SEED_ADMIN_NAME: "Owner",
  SEED_ADMIN_EMAIL: "Owner@Example.com",
  SEED_ADMIN_PASSWORD: "admin-password",
  SEED_MEMBER_NAME: "Partner",
  SEED_MEMBER_EMAIL: "partner@example.com",
  SEED_MEMBER_PASSWORD: "member-password",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.reset();
  vi.spyOn(console, "log").mockImplementation(() => undefined);
});

describe("seedAccounts", () => {
  it("reads an admin and a member from the environment, emails lower-cased", () => {
    expect(seedAccounts(VARS)).toEqual({
      admin: { name: "Owner", email: "owner@example.com", password: "admin-password" },
      member: { name: "Partner", email: "partner@example.com", password: "member-password" },
    });
  });

  it.each([
    ["a missing variable", { ...VARS, SEED_MEMBER_NAME: undefined }, "SEED_MEMBER_NAME"],
    ["a short password", { ...VARS, SEED_ADMIN_PASSWORD: "short" }, "SEED_ADMIN_PASSWORD"],
    ["a broken email", { ...VARS, SEED_ADMIN_EMAIL: "owner" }, "SEED_ADMIN_EMAIL"],
  ])("fails on %s and names it", (_case, vars, name) => {
    expect(() => seedAccounts(vars)).toThrow(name);
  });
});

describe("seed", () => {
  it("creates both accounts, the owner as admin and the other with the default role", async () => {
    mocks.results.push([], []);

    await seed(seedAccounts(VARS));

    expect(createUser.mock.calls).toEqual([
      [{ body: { ...seedAccounts(VARS).admin, role: "admin" } }],
      [{ body: seedAccounts(VARS).member }],
    ]);
  });

  it("leaves an existing account alone, password included", async () => {
    mocks.results.push([{ id: "u1" }], [{ id: "u2" }]);

    await seed(seedAccounts(VARS));

    expect(createUser).not.toHaveBeenCalled();
  });
});
