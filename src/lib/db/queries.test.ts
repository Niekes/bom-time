import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetSession } = vi.hoisted(() => ({
  mockGetSession: vi.fn<() => Promise<unknown>>(),
}));

vi.mock("next/headers", () => ({
  headers: vi.fn<() => Promise<Headers>>(() => Promise.resolve(new Headers())),
}));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession: mockGetSession } } }));

const { getUser } = await import("./queries");

beforeEach(() => {
  mockGetSession.mockReset();
});

describe("getUser", () => {
  it("returns null without a session", async () => {
    mockGetSession.mockResolvedValue(null);

    expect(await getUser()).toBeNull();
  });

  it("returns the session's user, role included, without a second query", async () => {
    mockGetSession.mockResolvedValue({ user: { id: "u1", role: "member" } });

    expect(await getUser()).toEqual({ id: "u1", role: "member" });
  });
});
