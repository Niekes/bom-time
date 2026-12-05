import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetUser, mockListProgress } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(),
  mockListProgress: vi.fn<(userId: string) => Promise<unknown[]>>(),
}));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("@/features/music/server/progress", () => ({ listProgress: mockListProgress }));

const { GET } = await import("@/app/api/music/progress/route");

const list = () => GET(new Request("http://localhost/api/music/progress"), {});

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser.mockResolvedValue({ id: "u1", role: "member" });
});

describe("GET /api/music/progress", () => {
  it("rejects a visitor", async () => {
    mockGetUser.mockResolvedValue(null);

    expect((await list()).status).toBe(401);
    expect(mockListProgress).not.toHaveBeenCalled();
  });

  it("lists only the signed-in user's history", async () => {
    mockListProgress.mockResolvedValue([{ videoId: "dQw4w9WgXcQ" }]);

    const res = await list();

    expect(mockListProgress).toHaveBeenCalledWith("u1");
    expect(await res.json()).toEqual([{ videoId: "dQw4w9WgXcQ" }]);
  });
});
