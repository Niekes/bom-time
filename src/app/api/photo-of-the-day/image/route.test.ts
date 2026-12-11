import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetUser, mockGetImage } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(),
  mockGetImage: vi.fn<(id: string) => Promise<Response | null>>(),
}));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("@/features/photo/server/photo", () => ({ getPhotoImage: mockGetImage }));

const { GET } = await import("@/app/api/photo-of-the-day/image/route");

const ID = "0f3a6c2e-9b1d-4e7a-8c5f-2d4b6a8e0c1f";

const get = (search: string) =>
  GET(new Request(`http://localhost/api/photo-of-the-day/image?${search}`), {});

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser.mockResolvedValue({ id: "u1" });
});

describe("GET /api/photo-of-the-day/image", () => {
  it("rejects a visitor", async () => {
    mockGetUser.mockResolvedValue(null);

    expect((await get(`id=${ID}`)).status).toBe(401);
    expect(mockGetImage).not.toHaveBeenCalled();
  });

  it("rejects anything but an Immich id", async () => {
    for (const search of ["", "id=", "id=a1", "id=../users/me", "day=2026-12-11"]) {
      expect((await get(search)).status).toBe(400);
    }
    expect(mockGetImage).not.toHaveBeenCalled();
  });

  it("sends the picture of the photo asked for", async () => {
    const picture = new Response("jpeg bytes", { headers: { "content-type": "image/jpeg" } });
    mockGetImage.mockResolvedValue(picture);

    const res = await get(`id=${ID}`);

    expect(res).toBe(picture);
    expect(mockGetImage).toHaveBeenCalledWith(ID);
  });

  it("says when there is no picture: no such photo in the Photo Album, or Immich does not send it", async () => {
    mockGetImage.mockResolvedValue(null);

    const res = await get(`id=${ID}`);

    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "unavailable" });
  });
});
