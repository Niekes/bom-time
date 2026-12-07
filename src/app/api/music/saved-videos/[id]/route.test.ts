import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetUser, store } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(),
  store: {
    saveVideo: vi.fn<(userId: string, videoId: string, input: unknown) => Promise<void>>(),
    unsaveVideo: vi.fn<(userId: string, videoId: string) => Promise<void>>(),
  },
}));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
const { mockFile } = vi.hoisted(() => ({
  mockFile: vi.fn<(userId: string, id: string, input: unknown) => Promise<unknown>>(),
}));
vi.mock("@/features/music/server/folders", () => ({ fileVideo: mockFile }));
vi.mock("@/features/music/server/saved-videos", () => store);

const { DELETE, PATCH, PUT } = await import("@/app/api/music/saved-videos/[id]/route");

const ID = "dQw4w9WgXcQ";
const SNAPSHOT = {
  title: "Never Gonna Give You Up",
  author: "Rick Astley",
  authorId: "UCuAXFkgsw1L7xaCfnd5JJOw",
  lengthSeconds: 212,
};
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const url = (id: string) => `http://localhost/api/music/saved-videos/${id}`;
const put = (id: string, body: unknown) =>
  PUT(new Request(url(id), { method: "PUT", body: JSON.stringify(body) }), ctx(id));
const del = (id: string) => DELETE(new Request(url(id), { method: "DELETE" }), ctx(id));

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser.mockResolvedValue({ id: "u1", role: "member" });
});

describe("/api/music/saved-videos/[id]", () => {
  it("rejects a visitor", async () => {
    mockGetUser.mockResolvedValue(null);

    expect((await put(ID, SNAPSHOT)).status).toBe(401);
    expect((await del(ID)).status).toBe(401);
    expect(store.saveVideo).not.toHaveBeenCalled();
    expect(store.unsaveVideo).not.toHaveBeenCalled();
  });

  it("saves the video for the user", async () => {
    expect(await (await put(ID, SNAPSHOT)).json()).toEqual({ ok: true });
    expect(store.saveVideo).toHaveBeenCalledWith("u1", ID, SNAPSHOT);
  });

  it("refuses a bad video id or snapshot", async () => {
    expect((await put("nope", SNAPSHOT)).status).toBe(400);
    expect((await put(ID, { ...SNAPSHOT, lengthSeconds: -1 })).status).toBe(400);
    expect((await put(ID, { ...SNAPSHOT, authorId: "x" })).status).toBe(400);
    expect((await del("nope")).status).toBe(400);
    expect(store.saveVideo).not.toHaveBeenCalled();
    expect(store.unsaveVideo).not.toHaveBeenCalled();
  });

  it("removes the video for the user", async () => {
    expect(await (await del(ID)).json()).toEqual({ ok: true });
    expect(store.unsaveVideo).toHaveBeenCalledWith("u1", ID);
  });
});

describe("PATCH: moving into a Folder", () => {
  const FOLDER = "00000000-0000-4000-8000-00000000000a";
  const move = (id: string, body: unknown) =>
    PATCH(new Request(url(id), { method: "PATCH", body: JSON.stringify(body) }), ctx(id));

  it("moves the user's saved item into a folder or to the top", async () => {
    mockFile.mockResolvedValue({ ok: true });

    expect(await (await move(ID, { folderId: FOLDER })).json()).toEqual({ ok: true });
    expect(mockFile).toHaveBeenCalledWith("u1", ID, { folderId: FOLDER });
    expect((await move(ID, { folderId: null })).status).toBe(200);
  });

  it("refuses a bad folder id, and answers 404 when the folder or item is not the user's", async () => {
    expect((await move(ID, { folderId: "x" })).status).toBe(400);
    expect(mockFile).not.toHaveBeenCalled();

    mockFile.mockResolvedValue({ ok: false, error: "not-found" });
    expect((await move(ID, { folderId: FOLDER })).status).toBe(404);
  });
});
