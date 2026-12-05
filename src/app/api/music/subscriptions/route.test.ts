import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetUser, mockList } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(),
  mockList: vi.fn<(userId: string) => Promise<unknown[]>>(),
}));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("@/features/music/server/subscriptions", () => ({ listSubscriptions: mockList }));

const { GET } = await import("@/app/api/music/subscriptions/route");

const list = () => GET(new Request("http://localhost/api/music/subscriptions"), {});

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser.mockResolvedValue({ id: "u1", role: "member" });
});

describe("GET /api/music/subscriptions", () => {
  it("rejects a visitor", async () => {
    mockGetUser.mockResolvedValue(null);

    expect((await list()).status).toBe(401);
    expect(mockList).not.toHaveBeenCalled();
  });

  it("lists only the signed-in user's Subscriptions", async () => {
    mockList.mockResolvedValue([{ channelId: "UCuAXFkgsw1L7xaCfnd5JJOw" }]);

    const res = await list();

    expect(mockList).toHaveBeenCalledWith("u1");
    expect(await res.json()).toEqual([{ channelId: "UCuAXFkgsw1L7xaCfnd5JJOw" }]);
  });
});
