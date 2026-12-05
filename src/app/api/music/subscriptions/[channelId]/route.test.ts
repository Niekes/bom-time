import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetUser, store } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(),
  store: {
    subscribe: vi.fn<(userId: string, channelId: string, input: unknown) => Promise<void>>(),
    unsubscribe: vi.fn<(userId: string, channelId: string) => Promise<void>>(),
  },
}));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("@/features/music/server/subscriptions", () => store);

const { DELETE, PUT } = await import("@/app/api/music/subscriptions/[channelId]/route");

const ID = "UCuAXFkgsw1L7xaCfnd5JJOw";
const CHANNEL = { name: "Rick Astley", thumbnail: "/api/music/stream/ggpht/abc=s176-c-k" };
const ctx = (channelId: string) => ({ params: Promise.resolve({ channelId }) });
const url = (id: string) => `http://localhost/api/music/subscriptions/${id}`;
const put = (id: string, body: unknown) =>
  PUT(new Request(url(id), { method: "PUT", body: JSON.stringify(body) }), ctx(id));
const del = (id: string) => DELETE(new Request(url(id), { method: "DELETE" }), ctx(id));

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser.mockResolvedValue({ id: "u1", role: "member" });
});

describe("/api/music/subscriptions/[channelId]", () => {
  it("rejects a visitor", async () => {
    mockGetUser.mockResolvedValue(null);

    expect((await put(ID, CHANNEL)).status).toBe(401);
    expect((await del(ID)).status).toBe(401);
    expect(store.subscribe).not.toHaveBeenCalled();
    expect(store.unsubscribe).not.toHaveBeenCalled();
  });

  it("subscribes the user to the channel", async () => {
    expect(await (await put(ID, CHANNEL)).json()).toEqual({ ok: true });
    expect(store.subscribe).toHaveBeenCalledWith("u1", ID, CHANNEL);
  });

  it("keeps a channel without an avatar", async () => {
    expect((await put(ID, { ...CHANNEL, thumbnail: null })).status).toBe(200);
  });

  it("refuses a bad channel id or an avatar off the proxy", async () => {
    expect((await put("nope", CHANNEL)).status).toBe(400);
    expect((await put(ID, { ...CHANNEL, thumbnail: "https://evil.example/a.png" })).status).toBe(
      400,
    );
    expect((await put(ID, { ...CHANNEL, name: " " })).status).toBe(400);
    expect((await del("nope")).status).toBe(400);
    expect(store.subscribe).not.toHaveBeenCalled();
    expect(store.unsubscribe).not.toHaveBeenCalled();
  });

  it("unsubscribes the user from the channel", async () => {
    expect(await (await del(ID)).json()).toEqual({ ok: true });
    expect(store.unsubscribe).toHaveBeenCalledWith("u1", ID);
  });
});
