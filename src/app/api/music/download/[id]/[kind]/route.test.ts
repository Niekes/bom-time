import { mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetUser, mockGetVideo } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(),
  mockGetVideo: vi.fn<(id: string) => Promise<unknown>>(),
}));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("@/features/music/server/invidious", () => ({
  getVideo: mockGetVideo,
  invidious: vi.fn<typeof fetch>().mockRejectedValue(new Error("down")),
  companionUrl: (path: string) => path,
}));

const { GET, PUT } = await import("@/app/api/music/download/[id]/[kind]/route");

const ID = "dQw4w9WgXcQ";
const DIR = join(tmpdir(), "bom-time-downloads");
const FILE = join(DIR, `${ID}-audio.m4a`);
const ctx = (id: string, kind: string) => ({ params: Promise.resolve({ id, kind }) });
const get = (headers: Record<string, string> = {}, id = ID, kind = "audio") =>
  GET(new Request(`http://localhost/api/music/download/${id}/${kind}`, { headers }), ctx(id, kind));

beforeAll(async () => {
  await mkdir(DIR, { recursive: true });
  await writeFile(FILE, "0123456789");
});
afterAll(() => rm(FILE, { force: true }));
beforeEach(() => {
  mockGetUser.mockResolvedValue({ id: "u1", role: "member" });
  mockGetVideo.mockResolvedValue({ ok: true, video: { title: "Ação: Rock'n'Roll (ao vivo)" } });
});

describe("GET /api/music/download/[id]/[kind]", () => {
  it("answers 404 for a Download not built yet", async () => {
    expect((await get({}, ID, "video")).status).toBe(404);
  });

  it("rejects a visitor, and an id or kind that cannot be one", async () => {
    expect((await get({}, "../../etc")).status).toBe(400);
    expect((await get({}, ID, "subtitles")).status).toBe(400);
    mockGetUser.mockResolvedValue(null);
    expect((await get()).status).toBe(401);
  });

  it("serves the whole file to save, under the video's title", async () => {
    const res = await get();

    expect(res.status).toBe(200);
    expect(await res.text()).toBe("0123456789");
    expect(res.headers.get("content-length")).toBe("10");
    expect(res.headers.get("accept-ranges")).toBe("bytes");
    expect(res.headers.get("content-disposition")).toBe(
      `attachment; filename="Acao: Rock'n'Roll (ao vivo).m4a"; filename*=UTF-8''A%C3%A7%C3%A3o%3A%20Rock%27n%27Roll%20%28ao%20vivo%29.m4a`,
    );
  });

  it("resumes from a byte range while the file is unchanged", async () => {
    const etag = (await get()).headers.get("etag") ?? "";

    const tail = await get({ range: "bytes=6-", "if-range": etag });
    expect(tail.status).toBe(206);
    expect(tail.headers.get("content-range")).toBe("bytes 6-9/10");
    expect(await tail.text()).toBe("6789");

    expect(await (await get({ range: "bytes=-3" })).text()).toBe("789");
    expect(await (await get({ range: "bytes=2-4" })).text()).toBe("234");
    expect((await get({ range: "bytes=-" })).status).toBe(200);
  });

  it("starts over when the file changed, and refuses a range past its end", async () => {
    const changed = await get({ range: "bytes=6-", "if-range": '"other"' });
    expect(changed.status).toBe(200);
    expect(await changed.text()).toBe("0123456789");

    const past = await get({ range: "bytes=20-" });
    expect(past.status).toBe(416);
    expect(past.headers.get("content-range")).toBe("bytes */10");
  });
});

describe("the saved file's name", () => {
  it("cuts a long title by characters, never through an emoji", async () => {
    mockGetVideo.mockResolvedValue({ ok: true, video: { title: `${"a".repeat(49)}🔥🔥` } });

    const res = await get();

    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toContain(`${"a".repeat(49)}%F0%9F%94%A5.m4a`);
  });

  it("names the file after the video id when the title is unknown", async () => {
    mockGetVideo.mockResolvedValue({ ok: false, reason: "upstream" });

    expect((await get()).headers.get("content-disposition")).toContain(`filename="${ID}.m4a"`);
  });
});

describe("PUT /api/music/download/[id]/[kind]", () => {
  it("refuses to build a Download Invidious cannot offer", async () => {
    const res = await PUT(new Request("http://localhost", { method: "PUT" }), ctx(ID, "video"));

    expect(await res.json()).toEqual({ state: "failed" });
  });
});
