import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetUser, mockList } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(),
  mockList: vi.fn<(userId: string) => Promise<unknown[]>>(),
}));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("@/features/music/server/saved-playlists", () => ({ listSavedPlaylists: mockList }));
vi.mock("@/features/music/server/playlist", () => ({
  // One saved playlist YouTube no longer has
  isPlaylistAvailable: (id: string) => Promise.resolve(id !== "PLxePK_DcKeKgkWmn6ZHauu6jAArZ52kZV"),
}));

const { GET } = await import("@/app/api/music/playlists/route");

const list = () => GET(new Request("http://localhost/api/music/playlists"), {});

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser.mockResolvedValue({ id: "u1", role: "member" });
});

describe("GET /api/music/playlists", () => {
  it("rejects a visitor", async () => {
    mockGetUser.mockResolvedValue(null);

    expect((await list()).status).toBe(401);
    expect(mockList).not.toHaveBeenCalled();
  });

  it("lists only the signed-in user's Saved Playlists, saying which no longer load", async () => {
    mockList.mockResolvedValue([
      { playlistId: "PLOHoVaTp8R7dfrJW5pumS0iD_dhlXKv17" },
      { playlistId: "PLxePK_DcKeKgkWmn6ZHauu6jAArZ52kZV" },
    ]);

    const res = await list();

    expect(mockList).toHaveBeenCalledWith("u1");
    expect(await res.json()).toEqual([
      { playlistId: "PLOHoVaTp8R7dfrJW5pumS0iD_dhlXKv17", available: true },
      { playlistId: "PLxePK_DcKeKgkWmn6ZHauu6jAArZ52kZV", available: false },
    ]);
  });
});
