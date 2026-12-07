import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetUser, mockCoverImage } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(),
  mockCoverImage: vi.fn<(id: string) => Promise<Response>>(() =>
    Promise.resolve(new Response(null, { status: 404 })),
  ),
}));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("@/features/music/server/cover", () => ({ coverImage: mockCoverImage }));

const { GET } = await import("@/app/api/music/cover/[id]/route");

const ID = "dQw4w9WgXcQ";
const get = (id: string) =>
  GET(new Request(`http://localhost/api/music/cover/${id}`), { params: Promise.resolve({ id }) });

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser.mockResolvedValue({ id: "u1", role: "member" });
});

describe("/api/music/cover/[id]", () => {
  it("rejects a visitor", async () => {
    mockGetUser.mockResolvedValue(null);

    expect((await get(ID)).status).toBe(401);
    expect(mockCoverImage).not.toHaveBeenCalled();
  });

  it("rejects an id that is no video id", async () => {
    expect((await get("../etc")).status).toBe(400);
    expect(mockCoverImage).not.toHaveBeenCalled();
  });

  it("answers with the video's Cover", async () => {
    expect((await get(ID)).status).toBe(404);
    expect(mockCoverImage).toHaveBeenCalledWith(ID);
  });
});
