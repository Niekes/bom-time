import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetUser, store } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(),
  store: {
    listFolders: vi.fn<(userId: string) => Promise<unknown[]>>(),
    createFolder: vi.fn<(userId: string, input: unknown) => Promise<unknown>>(),
  },
}));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("@/features/music/server/folders", () => store);

const { GET, POST } = await import("@/app/api/music/folders/route");

const URL_ = "http://localhost/api/music/folders";
const FOLDER = "00000000-0000-4000-8000-00000000000a";
const post = (body: unknown) =>
  POST(new Request(URL_, { method: "POST", body: JSON.stringify(body) }), {});

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser.mockResolvedValue({ id: "u1", role: "member" });
});

describe("/api/music/folders", () => {
  it("rejects a visitor", async () => {
    mockGetUser.mockResolvedValue(null);

    expect((await GET(new Request(URL_), {})).status).toBe(401);
    expect((await post({ name: "Chill", parentId: null })).status).toBe(401);
    expect(store.createFolder).not.toHaveBeenCalled();
  });

  it("lists the user's folders", async () => {
    store.listFolders.mockResolvedValue([{ id: FOLDER, name: "Chill", parentId: null }]);

    expect(await (await GET(new Request(URL_), {})).json()).toEqual([
      { id: FOLDER, name: "Chill", parentId: null },
    ]);
    expect(store.listFolders).toHaveBeenCalledWith("u1");
  });

  it("makes a folder and answers with its id, trimming the name", async () => {
    store.createFolder.mockResolvedValue({ ok: true, id: FOLDER });

    const response = await post({ name: " Chill ", parentId: null });

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ id: FOLDER });
    expect(store.createFolder).toHaveBeenCalledWith("u1", { name: "Chill", parentId: null });
  });

  it("refuses an empty name or a bad parent, and a parent that is not the user's", async () => {
    expect((await post({ name: " ", parentId: null })).status).toBe(400);
    expect((await post({ name: "Chill", parentId: "../x" })).status).toBe(400);
    expect(store.createFolder).not.toHaveBeenCalled();

    store.createFolder.mockResolvedValue({ ok: false, error: "not-found" });
    expect((await post({ name: "Chill", parentId: FOLDER })).status).toBe(404);
  });
});
