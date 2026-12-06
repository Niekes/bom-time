import { runInNewContext } from "node:vm";

import { describe, expect, it, vi } from "vite-plus/test";

const { getUser } = vi.hoisted(() => ({ getUser: vi.fn<() => Promise<unknown>>() }));
vi.mock("@/lib/db/queries", () => ({ getUser }));

const { GET } = await import("@/app/sw/route");

const get = () => GET(new Request("http://localhost/sw?build=1"), undefined);

describe("GET /sw", () => {
  it("serves the service worker as a script that runs itself, never from a stale cache", async () => {
    getUser.mockResolvedValue({ id: "u1" });

    const response = await get();
    const source = await response.text();

    expect(response.headers.get("content-type")).toBe("text/javascript; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe("no-cache");
    expect(source).toMatch(/^\(.*\)\(self\);\n$/s);
    // Runs on its own, with nothing but the worker's scope: it reaches nothing from its module
    const listened: string[] = [];
    const self = {
      location: { href: "http://localhost/sw?build=1" },
      addEventListener: (type: string) => listened.push(type),
    };
    runInNewContext(source, { self, URL });
    expect(listened).toEqual(["install", "activate", "fetch"]);
  });

  it("answers 401 without a session", async () => {
    getUser.mockResolvedValue(null);

    expect((await get()).status).toBe(401);
  });
});
