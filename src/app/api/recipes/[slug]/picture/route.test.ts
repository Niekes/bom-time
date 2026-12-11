import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetUser, mockPicture } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(),
  mockPicture:
    vi.fn<(slug: string, size: string) => Promise<{ body: ReadableStream; type: string } | null>>(),
}));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("@/features/recipes/server/picture", () => ({ recipePicture: mockPicture }));

const { GET } = await import("@/app/api/recipes/[slug]/picture/route");

const get = (slug: string, query = "") =>
  GET(new Request(`http://localhost/api/recipes/${slug}/picture${query}`), {
    params: Promise.resolve({ slug }),
  });

beforeEach(() => {
  mockGetUser.mockResolvedValue({ id: "u1", role: "member" });
  mockPicture.mockImplementation(() =>
    Promise.resolve({ body: new Response("jpeg").body as ReadableStream, type: "image/jpeg" }),
  );
});

describe("GET /api/recipes/[slug]/picture", () => {
  it("sends a user the Recipe Picture in the size asked, a thumbnail otherwise", async () => {
    const response = await get("granola", "?size=preview");

    expect(await response.text()).toBe("jpeg");
    expect(response.headers.get("content-type")).toBe("image/jpeg");
    expect(response.headers.get("cache-control")).toBe("private, max-age=31536000, immutable");
    expect(mockPicture).toHaveBeenLastCalledWith("granola", "preview");
    await get("granola", "?size=original");
    expect(mockPicture).toHaveBeenLastCalledWith("granola", "thumbnail");
  });

  it("answers 404 without a picture, 400 to a bad slug and 401 to a visitor", async () => {
    mockPicture.mockResolvedValue(null);
    expect((await get("granola")).status).toBe(404);
    expect((await get("../etc")).status).toBe(400);
    mockGetUser.mockResolvedValue(null);
    expect((await get("granola")).status).toBe(401);
  });
});
