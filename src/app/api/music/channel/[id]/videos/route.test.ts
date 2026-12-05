import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import type { ChannelVideosPage } from "@/features/music/types/channel";

const { mockGetUser } = vi.hoisted(() => ({ mockGetUser: vi.fn<() => Promise<unknown>>() }));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
// Marks every video half seen, for the user it is called with
vi.mock("@/features/music/server/progress", () => ({
  withProgress: (userId: string, page: { items: object[] }) =>
    Promise.resolve({
      ...page,
      items: page.items.map((item) => ({ ...item, progress: userId === "u1" ? 0.5 : 0 })),
    }),
}));
const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);
// Set before the route loads, so the real env module reads it
vi.stubEnv("INVIDIOUS_URL", "http://invidious:3000");

const { GET } = await import("@/app/api/music/channel/[id]/videos/route");

const ID = "UCuAXFkgsw1L7xaCfnd5JJOw";
const VIDEO = {
  type: "video",
  videoId: "4uPCwfHYAlk",
  title: "Hold Me In Your Arms",
  author: "Rick Astley",
  lengthSeconds: 277,
  published: 1795716658,
  liveNow: false,
  isUpcoming: false,
};

// Shaped like Invidious's: about 5000 characters, padding escaped as %3D
const TOKEN = `4qmFsgL${"tHBIYVUN1QVhGa2dzdzFM".repeat(240)}VmxkQg%3D%3D`;

const videos = (id: string, query = "") =>
  GET(new Request(`http://localhost/api/music/channel/${id}/videos${query}`), {
    params: Promise.resolve({ id }),
  });

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser.mockResolvedValue({ id: "u1", role: "member" });
});

describe("GET /api/music/channel/[id]/videos", () => {
  it("rejects a visitor", async () => {
    mockGetUser.mockResolvedValue(null);

    expect((await videos(ID)).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects an id that is not a channel and a malformed token", async () => {
    expect((await videos("../api/v1/stats")).status).toBe(400);
    expect((await videos(ID, "?continuation=a%26b")).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns a page of videos with the user's progress and the token for the next one", async () => {
    fetchMock.mockResolvedValue(Response.json({ videos: [VIDEO], continuation: "next-1" }));

    const res = await videos(ID, `?${new URLSearchParams({ continuation: TOKEN })}`);

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `http://invidious:3000/api/v1/channels/${ID}/videos?${new URLSearchParams({ continuation: TOKEN })}`,
    );
    const page = (await res.json()) as ChannelVideosPage;
    expect(page.next).toBe("next-1");
    expect(page.items.map((item) => [item.videoId, item.progress])).toEqual([["4uPCwfHYAlk", 0.5]]);
  });

  it("answers 502 when Invidious fails", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 500 }));

    expect((await videos(ID)).status).toBe(502);
  });
});
