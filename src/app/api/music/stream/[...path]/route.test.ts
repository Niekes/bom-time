import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetSession, mockStream } = vi.hoisted(() => ({
  mockGetSession: vi.fn<() => Promise<unknown>>(),
  mockStream: vi.fn<(path: string, request: Request) => Promise<Response>>(),
}));
// One level below getUser, so the real session check runs
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession: mockGetSession } } }));
vi.mock("next/headers", () => ({ headers: () => Promise.resolve(new Headers()) }));
vi.mock("@/features/music/server/stream", () => ({ streamFromInvidious: mockStream }));

const { GET } = await import("@/app/api/music/stream/[...path]/route");

const request = new Request(
  "http://localhost/api/music/stream/googlevideo/rr1---sn-ab5l6n7y.googlevideo.com/videoplayback?itag=1",
);
const ctx = {
  params: Promise.resolve({
    path: ["googlevideo", "rr1---sn-ab5l6n7y.googlevideo.com", "videoplayback"],
  }),
};

beforeEach(() => {
  vi.clearAllMocks();
  mockGetSession.mockResolvedValue({ user: { id: "u1" } });
});

describe("GET /api/music/stream/[...path]", () => {
  it("rejects a visitor", async () => {
    mockGetSession.mockResolvedValue(null);

    expect((await GET(request, ctx)).status).toBe(401);
    expect(mockStream).not.toHaveBeenCalled();
  });

  it("streams the requested Invidious path for a user", async () => {
    const answer = new Response("bytes", { status: 206 });
    mockStream.mockResolvedValue(answer);

    expect(await GET(request, ctx)).toBe(answer);
    expect(mockStream).toHaveBeenCalledWith(
      "googlevideo/rr1---sn-ab5l6n7y.googlevideo.com/videoplayback",
      request,
    );
  });
});
