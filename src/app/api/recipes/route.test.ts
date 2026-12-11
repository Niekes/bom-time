import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetUser, mockList } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(),
  mockList: vi.fn<(locale: string) => Promise<unknown>>(),
}));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("next-intl/server", () => ({ getLocale: () => Promise.resolve("pt-BR") }));
vi.mock("@/features/recipes/server/recipes", () => ({ listRecipes: mockList }));

const { GET } = await import("@/app/api/recipes/route");

beforeEach(() => {
  mockGetUser.mockResolvedValue({ id: "u1", role: "member" });
  mockList.mockResolvedValue([{ slug: "granola", title: "Granola", picture: true }]);
});

describe("GET /api/recipes", () => {
  it("sends a user every Recipe in their Language, and 401 to a visitor", async () => {
    const response = await GET(new Request("http://localhost/api/recipes"), {});

    expect(await response.json()).toEqual([{ slug: "granola", title: "Granola", picture: true }]);
    expect(mockList).toHaveBeenCalledWith("pt-BR");
    mockGetUser.mockResolvedValue(null);
    expect((await GET(new Request("http://localhost/api/recipes"), {})).status).toBe(401);
  });
});
