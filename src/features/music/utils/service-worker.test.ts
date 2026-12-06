import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { serviceWorker, type WorkerScope } from "@/features/music/utils/service-worker";

// An in-memory CacheStorage: caches by name, each a map from path to response
const stored = new Map<string, Map<string, Response>>();
const keyOf = (request: Request | string) =>
  typeof request === "string" ? request : new URL(request.url).pathname;
const caches = {
  open: (name: string) => {
    const cache = stored.get(name) ?? new Map<string, Response>();
    stored.set(name, cache);
    return Promise.resolve({
      put: (path: string, response: Response) => {
        cache.set(path, response);
        return Promise.resolve();
      },
    });
  },
  keys: () => Promise.resolve([...stored.keys()]),
  delete: (name: string) => Promise.resolve(stored.delete(name)),
  match: (request: Request | string, { cacheName }: { cacheName: string }) =>
    Promise.resolve(stored.get(cacheName)?.get(keyOf(request))),
} as unknown as CacheStorage;

// The network: path to body, everything else 404; `offline` makes every fetch fail
let offline = false;
const site = new Map<string, string>();
const fetchMock = vi.fn<typeof fetch>((input) => {
  if (offline) return Promise.reject(new TypeError("offline"));
  const body = site.get(keyOf(input as Request | string));
  return Promise.resolve(new Response(body ?? null, { status: body === undefined ? 404 : 200 }));
});

const listeners = new Map<string, (event: never) => void>();
const scope: WorkerScope = {
  location: { href: "http://x/sw?build=42" },
  caches,
  fetch: fetchMock,
  skipWaiting: vi.fn<() => Promise<void>>(() => Promise.resolve()),
  clients: { claim: vi.fn<() => Promise<void>>(() => Promise.resolve()) },
  addEventListener: (type: string, listener: (event: never) => void) => {
    listeners.set(type, listener);
  },
};

const lifecycle = async (type: "install" | "activate") => {
  let done: Promise<unknown> = Promise.resolve();
  listeners.get(type)?.({ waitUntil: (promise: Promise<unknown>) => (done = promise) } as never);
  await done;
};
// What the worker answers for a request, or null when it leaves it to the browser
const answer = async (url: string, { mode = "cors", ...init }: RequestInit = {}) => {
  // A page cannot build a navigation request itself
  const request = new Request(`http://x${url}`, init);
  Object.defineProperty(request, "mode", { value: mode });
  const held: { response?: Promise<Response> } = {};
  listeners.get("fetch")?.({
    request,
    respondWith: (response: Promise<Response>) => {
      held.response = response;
    },
  } as never);
  return held.response ? await held.response : null;
};

beforeEach(() => {
  stored.clear();
  site.clear();
  offline = false;
  vi.clearAllMocks();
  serviceWorker(scope);
});

describe("serviceWorker: install", () => {
  it("caches the offline page and every file it can load, followed through its scripts", async () => {
    site.set(
      "/offline",
      '<script src="/_next/static/chunks/a.js?dpl=42"></script><link href="/_next/static/chunks/s.css">',
    );
    site.set(
      "/_next/static/chunks/a.js",
      'e.l("static/chunks/shaka.js");e.l("static/chunks/a.js")',
    );
    site.set("/_next/static/chunks/s.css", "url(/_next/static/media/font.woff2)");
    site.set("/_next/static/chunks/shaka.js", "shaka");
    site.set("/_next/static/media/font.woff2", "font");

    await lifecycle("install");

    expect([...(stored.get("offline-42")?.keys() ?? [])].sort()).toEqual([
      "/_next/static/chunks/a.js",
      "/_next/static/chunks/s.css",
      "/_next/static/chunks/shaka.js",
      "/_next/static/media/font.woff2",
      "/offline",
    ]);
    expect(fetchMock).toHaveBeenCalledWith("/offline", { cache: "no-store" });
    expect(scope.skipWaiting).toHaveBeenCalled();
  });

  it("skips a file that is gone, and fails (keeping the last worker) without the offline page", async () => {
    site.set("/offline", '<script src="/_next/static/chunks/gone.js"></script>');
    await lifecycle("install");
    expect([...(stored.get("offline-42")?.keys() ?? [])]).toEqual(["/offline"]);

    site.clear();
    await expect(lifecycle("install")).rejects.toThrow("The offline page answered 404");
  });
});

describe("serviceWorker: activate", () => {
  it("drops the last build's offline page, keeps this one's and the thumbnails, and takes over", async () => {
    for (const name of ["offline-41", "offline-42", "thumbnails"]) await caches.open(name);

    await lifecycle("activate");

    expect([...stored.keys()]).toEqual(["offline-42", "thumbnails"]);
    expect(scope.clients.claim).toHaveBeenCalled();
  });
});

describe("serviceWorker: fetch", () => {
  beforeEach(async () => {
    site.set("/offline", "offline page");
    site.set("/music", "feed");
    await lifecycle("install");
    const thumbnails = await caches.open("thumbnails");
    await thumbnails.put("/api/music/stream/vi/abc/mqdefault.jpg", new Response("thumb"));
    site.set("/_next/static/chunks/x.js", "x");
    await (
      await caches.open("offline-42")
    ).put("/_next/static/chunks/x.js", new Response("cached x"));
  });

  it("goes to the network first, so an online page never comes from a cache", async () => {
    expect(await (await answer("/music", { mode: "navigate" }))?.text()).toBe("feed");
    expect(await (await answer("/_next/static/chunks/x.js?dpl=42"))?.text()).toBe("x");
  });

  it("answers from the caches only when the network fails, whatever the page's address", async () => {
    offline = true;

    expect(await (await answer("/music/library", { mode: "navigate" }))?.text()).toBe(
      "offline page",
    );
    expect(await (await answer("/_next/static/chunks/x.js?dpl=42"))?.text()).toBe("cached x");
    expect(await (await answer("/api/music/stream/vi/abc/mqdefault.jpg"))?.text()).toBe("thumb");
    expect((await answer("/api/music/stream/vi/zzz/mqdefault.jpg"))?.type).toBe("error");
  });

  it("leaves everything else to the browser: other requests, downloads, and anything but GET", async () => {
    expect(await answer("/api/music/progress/abc")).toBeNull();
    expect(await answer("/music", { method: "POST", mode: "navigate" })).toBeNull();
    expect(await answer("/api/music/download/abc/audio", { mode: "navigate" })).toBeNull();
  });
});
