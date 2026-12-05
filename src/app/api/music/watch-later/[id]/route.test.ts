import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetUser, store } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(),
  store: {
    addToWatchLater: vi.fn<(userId: string, videoId: string, input: unknown) => Promise<void>>(),
    removeFromWatchLater: vi.fn<(userId: string, videoId: string) => Promise<void>>(),
  },
}));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("@/features/music/server/watch-later", () => store);

const { DELETE, PUT } = await import("@/app/api/music/watch-later/[id]/route");

const ID = "dQw4w9WgXcQ";
const SNAPSHOT = {
  title: "Never Gonna Give You Up",
  author: "Rick Astley",
  authorId: "UCuAXFkgsw1L7xaCfnd5JJOw",
  lengthSeconds: 212,
};
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const url = (id: string) => `http://localhost/api/music/watch-later/${id}`;
const put = (id: string, body: unknown) =>
  PUT(new Request(url(id), { method: "PUT", body: JSON.stringify(body) }), ctx(id));
const del = (id: string) => DELETE(new Request(url(id), { method: "DELETE" }), ctx(id));

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser.mockResolvedValue({ id: "u1", role: "member" });
});

describe("/api/music/watch-later/[id]", () => {
  it("rejects a visitor", async () => {
    mockGetUser.mockResolvedValue(null);

    expect((await put(ID, SNAPSHOT)).status).toBe(401);
    expect((await del(ID)).status).toBe(401);
    expect(store.addToWatchLater).not.toHaveBeenCalled();
    expect(store.removeFromWatchLater).not.toHaveBeenCalled();
  });

  it("saves the video for the user", async () => {
    expect(await (await put(ID, SNAPSHOT)).json()).toEqual({ ok: true });
    expect(store.addToWatchLater).toHaveBeenCalledWith("u1", ID, SNAPSHOT);
  });

  it("refuses a bad video id or snapshot", async () => {
    expect((await put("nope", SNAPSHOT)).status).toBe(400);
    expect((await put(ID, { ...SNAPSHOT, lengthSeconds: -1 })).status).toBe(400);
    expect((await put(ID, { ...SNAPSHOT, authorId: "x" })).status).toBe(400);
    expect((await del("nope")).status).toBe(400);
    expect(store.addToWatchLater).not.toHaveBeenCalled();
    expect(store.removeFromWatchLater).not.toHaveBeenCalled();
  });

  it("removes the video for the user", async () => {
    expect(await (await del(ID)).json()).toEqual({ ok: true });
    expect(store.removeFromWatchLater).toHaveBeenCalledWith("u1", ID);
  });
});
