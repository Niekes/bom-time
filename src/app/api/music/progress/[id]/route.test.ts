import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetUser, store } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(),
  store: {
    getProgress: vi.fn<(userId: string, videoId: string) => Promise<unknown>>(),
    saveProgress: vi.fn<(userId: string, videoId: string, input: unknown) => Promise<void>>(),
    deleteProgress: vi.fn<(userId: string, videoId: string) => Promise<void>>(),
  },
}));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("@/features/music/server/progress", () => store);

const { DELETE, GET, PUT } = await import("@/app/api/music/progress/[id]/route");

const ID = "dQw4w9WgXcQ";
const SAVE = {
  position: 61,
  duration: 212,
  title: "Never Gonna Give You Up",
  author: "Rick Astley",
  authorId: "UCuAXFkgsw1L7xaCfnd5JJOw",
};
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const url = (id: string) => `http://localhost/api/music/progress/${id}`;
const put = (id: string, body: unknown) =>
  PUT(new Request(url(id), { method: "PUT", body: JSON.stringify(body) }), ctx(id));

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser.mockResolvedValue({ id: "u1", role: "member" });
});

describe("/api/music/progress/[id]", () => {
  it("rejects a visitor on every method", async () => {
    mockGetUser.mockResolvedValue(null);

    expect((await GET(new Request(url(ID)), ctx(ID))).status).toBe(401);
    expect((await put(ID, SAVE)).status).toBe(401);
    expect((await DELETE(new Request(url(ID)), ctx(ID))).status).toBe(401);
    expect(Object.values(store).every((fn) => fn.mock.calls.length === 0)).toBe(true);
  });

  it("returns the user's saved position", async () => {
    store.getProgress.mockResolvedValue({ position: 61, duration: 212 });

    const res = await GET(new Request(url(ID)), ctx(ID));

    expect(store.getProgress).toHaveBeenCalledWith("u1", ID);
    expect(await res.json()).toEqual({ position: 61, duration: 212 });
  });

  it("saves the user's position with the video's snapshot", async () => {
    expect((await put(ID, SAVE)).status).toBe(200);
    expect(store.saveProgress).toHaveBeenCalledWith("u1", ID, SAVE);
  });

  it("rejects an id that cannot be a video and a malformed position", async () => {
    expect((await GET(new Request(url("nope")), ctx("nope"))).status).toBe(400);
    expect((await put("nope", SAVE)).status).toBe(400);
    expect((await DELETE(new Request(url("nope")), ctx("nope"))).status).toBe(400);
    expect((await put(ID, { ...SAVE, position: -1 })).status).toBe(400);
    expect((await put(ID, { ...SAVE, duration: 0 })).status).toBe(400);
    expect(store.saveProgress).not.toHaveBeenCalled();
    expect(store.deleteProgress).not.toHaveBeenCalled();
  });

  it("removes the entry from the user's history", async () => {
    expect((await DELETE(new Request(url(ID)), ctx(ID))).status).toBe(200);
    expect(store.deleteProgress).toHaveBeenCalledWith("u1", ID);
  });
});
