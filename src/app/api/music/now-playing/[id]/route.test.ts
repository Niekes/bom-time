import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetUser, mockGetNowPlaying } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(),
  mockGetNowPlaying: vi.fn<(...args: unknown[]) => Promise<unknown>>(() =>
    Promise.resolve({ ok: false, reason: "notFound" }),
  ),
}));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("@/features/music/server/now-playing", () => ({ getNowPlaying: mockGetNowPlaying }));

const { GET } = await import("@/app/api/music/now-playing/[id]/route");

const ID = "dQw4w9WgXcQ";
const USER = { id: "u1", role: "member", skipCategories: ["sponsor"] };
const get = (id: string, query = "") =>
  GET(new Request(`http://localhost/api/music/now-playing/${id}${query}`), {
    params: Promise.resolve({ id }),
  });

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser.mockResolvedValue(USER);
});

describe("/api/music/now-playing/[id]", () => {
  it("rejects a visitor", async () => {
    mockGetUser.mockResolvedValue(null);

    expect((await get(ID)).status).toBe(401);
    expect(mockGetNowPlaying).not.toHaveBeenCalled();
  });

  it("rejects an id that is no video id", async () => {
    expect((await get("../etc")).status).toBe(400);
    expect(mockGetNowPlaying).not.toHaveBeenCalled();
  });

  it("loads the video for the user, with the list of ?list= or none", async () => {
    await get(ID, "?list=WL");
    await get(ID);

    expect(mockGetNowPlaying).toHaveBeenNthCalledWith(1, ID, "WL", USER);
    expect(mockGetNowPlaying).toHaveBeenNthCalledWith(2, ID, null, USER);
  });
});
