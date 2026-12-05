import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetUser, mockGetFeed } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(),
  mockGetFeed: vi.fn<(userId: string) => Promise<unknown>>(),
}));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("@/features/music/server/feed", () => ({ getFeed: mockGetFeed }));

const { GET } = await import("@/app/api/music/feed/route");

const feed = () => GET(new Request("http://localhost/api/music/feed"), {});

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser.mockResolvedValue({ id: "u1", role: "member" });
});

describe("GET /api/music/feed", () => {
  it("rejects a visitor", async () => {
    mockGetUser.mockResolvedValue(null);

    expect((await feed()).status).toBe(401);
    expect(mockGetFeed).not.toHaveBeenCalled();
  });

  it("returns the signed-in user's Feed", async () => {
    mockGetFeed.mockResolvedValue({ subscribed: false, items: [] });

    const res = await feed();

    expect(mockGetFeed).toHaveBeenCalledWith("u1");
    expect(await res.json()).toEqual({ subscribed: false, items: [] });
  });
});
