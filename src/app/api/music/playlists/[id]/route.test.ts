import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetUser, store } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(),
  store: {
    savePlaylist: vi.fn<(userId: string, playlistId: string, input: unknown) => Promise<void>>(),
    removeSavedPlaylist: vi.fn<(userId: string, playlistId: string) => Promise<void>>(),
  },
}));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("@/features/music/server/saved-playlists", () => store);

const { DELETE, PUT } = await import("@/app/api/music/playlists/[id]/route");

const ID = "PLOHoVaTp8R7dfrJW5pumS0iD_dhlXKv17";
const SNAPSHOT = { title: "KPop 2026", author: "Top Charts" };
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const url = (id: string) => `http://localhost/api/music/playlists/${id}`;
const put = (id: string, body: unknown) =>
  PUT(new Request(url(id), { method: "PUT", body: JSON.stringify(body) }), ctx(id));
const del = (id: string) => DELETE(new Request(url(id), { method: "DELETE" }), ctx(id));

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser.mockResolvedValue({ id: "u1", role: "member" });
});

describe("/api/music/playlists/[id]", () => {
  it("rejects a visitor", async () => {
    mockGetUser.mockResolvedValue(null);

    expect((await put(ID, SNAPSHOT)).status).toBe(401);
    expect((await del(ID)).status).toBe(401);
    expect(store.savePlaylist).not.toHaveBeenCalled();
    expect(store.removeSavedPlaylist).not.toHaveBeenCalled();
  });

  it("saves the playlist for the user", async () => {
    expect(await (await put(ID, SNAPSHOT)).json()).toEqual({ ok: true });
    expect(store.savePlaylist).toHaveBeenCalledWith("u1", ID, SNAPSHOT);
  });

  it("refuses a mix, a bad id or a bad snapshot", async () => {
    expect((await put("RDdQw4w9WgXcQ", SNAPSHOT)).status).toBe(400);
    expect((await put("../x", SNAPSHOT)).status).toBe(400);
    expect((await put(ID, { ...SNAPSHOT, title: "x".repeat(501) })).status).toBe(400);
    expect((await del("nope")).status).toBe(400);
    expect(store.savePlaylist).not.toHaveBeenCalled();
    expect(store.removeSavedPlaylist).not.toHaveBeenCalled();
  });

  it("removes the playlist for the user", async () => {
    expect(await (await del(ID)).json()).toEqual({ ok: true });
    expect(store.removeSavedPlaylist).toHaveBeenCalledWith("u1", ID);
  });
});
