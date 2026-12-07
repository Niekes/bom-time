import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetUser, store } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(),
  store: {
    moveFolder: vi.fn<(userId: string, id: string, change: unknown) => Promise<unknown>>(),
    deleteFolder: vi.fn<(userId: string, id: string) => Promise<unknown>>(),
  },
}));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("@/features/music/server/folders", () => store);

const { DELETE, PATCH } = await import("@/app/api/music/folders/[id]/route");

const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const url = (id: string) => `http://localhost/api/music/folders/${id}`;
const patch = (id: string, body: unknown) =>
  PATCH(new Request(url(id), { method: "PATCH", body: JSON.stringify(body) }), ctx(id));
const del = (id: string) => DELETE(new Request(url(id), { method: "DELETE" }), ctx(id));

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser.mockResolvedValue({ id: "u1", role: "member" });
  store.moveFolder.mockResolvedValue({ ok: true });
  store.deleteFolder.mockResolvedValue({ ok: true });
});

describe("/api/music/folders/[id]", () => {
  it("rejects a visitor", async () => {
    mockGetUser.mockResolvedValue(null);

    expect((await patch(A, { parentId: null })).status).toBe(401);
    expect((await del(A)).status).toBe(401);
    expect(store.moveFolder).not.toHaveBeenCalled();
    expect(store.deleteFolder).not.toHaveBeenCalled();
  });

  it("moves the user's folder", async () => {
    expect(await (await patch(A, { parentId: B })).json()).toEqual({ ok: true });
    expect(store.moveFolder).toHaveBeenCalledWith("u1", A, { parentId: B });
  });

  it("answers 404 for a folder that is not the user's, 409 for a move into itself", async () => {
    store.moveFolder.mockResolvedValueOnce({ ok: false, error: "not-found" });
    expect((await patch(A, { parentId: null })).status).toBe(404);

    store.moveFolder.mockResolvedValueOnce({ ok: false, error: "cycle" });
    expect((await patch(A, { parentId: B })).status).toBe(409);
  });

  it("refuses a bad id or a bad change", async () => {
    expect((await patch("nope", { parentId: null })).status).toBe(400);
    expect((await patch(A, { parentId: "x" })).status).toBe(400);
    expect((await del("nope")).status).toBe(400);
    expect(store.moveFolder).not.toHaveBeenCalled();
    expect(store.deleteFolder).not.toHaveBeenCalled();
  });

  it("deletes the user's folder, and answers 404 for another's", async () => {
    expect(await (await del(A)).json()).toEqual({ ok: true });
    expect(store.deleteFolder).toHaveBeenCalledWith("u1", A);

    store.deleteFolder.mockResolvedValueOnce({ ok: false, error: "not-found" });
    expect((await del(B)).status).toBe(404);
  });
});
