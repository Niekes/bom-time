import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetUser, mockSet } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(),
  mockSet: vi.fn<(userId: string, kinds: string[]) => Promise<void>>(),
}));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("@/features/profile/server/skip-categories", () => ({ setSkipCategories: mockSet }));

const { PUT } = await import("@/app/api/profile/skip-categories/route");

const put = (body: unknown) =>
  PUT(
    new Request("http://localhost/api/profile/skip-categories", {
      method: "PUT",
      body: JSON.stringify(body),
    }),
    {},
  );

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser.mockResolvedValue({ id: "u1" });
});

describe("PUT /api/profile/skip-categories", () => {
  it("rejects a visitor", async () => {
    mockGetUser.mockResolvedValue(null);

    expect((await put({ skipCategories: [] })).status).toBe(401);
    expect(mockSet).not.toHaveBeenCalled();
  });

  it("rejects an unknown kind", async () => {
    expect((await put({ skipCategories: ["sponsor", "music_offtopic"] })).status).toBe(400);
    expect((await put({})).status).toBe(400);
    expect(mockSet).not.toHaveBeenCalled();
  });

  it("stores the user's kinds once each, in a fixed order", async () => {
    const res = await put({ skipCategories: ["outro", "sponsor", "outro"] });

    expect(await res.json()).toEqual({ skipCategories: ["sponsor", "outro"] });
    expect(mockSet).toHaveBeenCalledWith("u1", ["sponsor", "outro"]);
  });

  it("stores an empty choice: skip nothing", async () => {
    expect((await put({ skipCategories: [] })).status).toBe(200);
    expect(mockSet).toHaveBeenCalledWith("u1", []);
  });
});
