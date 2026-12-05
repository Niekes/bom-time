import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

type Result = { ok: true } | { ok: false; reason: "last" | "missing" };
const { mockGetSession, mockDeletePasskey } = vi.hoisted(() => ({
  mockGetSession: vi.fn<() => Promise<unknown>>(),
  mockDeletePasskey: vi.fn<(userId: string, passkeyId: string) => Promise<Result>>(),
}));
// Mocks one layer below getUser, so the route runs the real session check
vi.mock("next/headers", () => ({ headers: () => Promise.resolve(new Headers()) }));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession: mockGetSession } } }));
vi.mock("@/features/profile/server/passkeys", () => ({ deletePasskey: mockDeletePasskey }));

const { DELETE } = await import("@/app/api/profile/passkeys/[id]/route");

const del = () =>
  DELETE(new Request("http://localhost/api/profile/passkeys/pk1", { method: "DELETE" }), {
    params: Promise.resolve({ id: "pk1" }),
  });

beforeEach(() => {
  vi.clearAllMocks();
  mockGetSession.mockResolvedValue({ user: { id: "u1" } });
});

describe("DELETE /api/profile/passkeys/[id]", () => {
  it("rejects a visitor", async () => {
    mockGetSession.mockResolvedValue(null);

    expect((await del()).status).toBe(401);
    expect(mockDeletePasskey).not.toHaveBeenCalled();
  });

  it("deletes the signed-in user's passkey", async () => {
    mockDeletePasskey.mockResolvedValue({ ok: true });

    expect((await del()).status).toBe(200);
    expect(mockDeletePasskey).toHaveBeenCalledWith("u1", "pk1");
  });

  it.each([
    ["last", 409],
    ["missing", 404],
  ] as const)("answers a refused delete (%s) with %i", async (reason, status) => {
    mockDeletePasskey.mockResolvedValue({ ok: false, reason });

    expect((await del()).status).toBe(status);
  });
});
