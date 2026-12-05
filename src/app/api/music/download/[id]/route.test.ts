import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetUser, mockDownloadInfo } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(),
  mockDownloadInfo: vi.fn<(id: string) => Promise<unknown>>(),
}));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("@/features/music/server/download", () => ({ downloadInfo: mockDownloadInfo }));

const { GET } = await import("@/app/api/music/download/[id]/route");

const ID = "dQw4w9WgXcQ";
const INFO = { video: null, audio: { size: 3_000_000, state: "none" } };
const get = (id: string) =>
  GET(new Request(`http://localhost/api/music/download/${id}`), {
    params: Promise.resolve({ id }),
  });

beforeEach(() => {
  mockGetUser.mockResolvedValue({ id: "u1", role: "member" });
  mockDownloadInfo.mockResolvedValue(INFO);
});

describe("GET /api/music/download/[id]", () => {
  it("answers the video's Downloads to a user, and nothing to a visitor or a bad id", async () => {
    expect(await (await get(ID)).json()).toEqual(INFO);
    expect((await get("../etc")).status).toBe(400);
    mockGetUser.mockResolvedValue(null);
    expect((await get(ID)).status).toBe(401);
  });
});
