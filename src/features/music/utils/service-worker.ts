type Extendable = { waitUntil: (promise: Promise<unknown>) => void };
type Fetch = { request: Request; respondWith: (response: Promise<Response>) => void };

/** The parts of a service worker's global scope the worker below uses. */
export type WorkerScope = {
  location: { href: string };
  caches: CacheStorage;
  fetch: typeof fetch;
  skipWaiting: () => Promise<void>;
  clients: { claim: () => Promise<void> };
  addEventListener: ((
    type: "install" | "activate",
    listener: (event: Extendable) => void,
  ) => void) &
    ((type: "fetch", listener: (event: Fetch) => void) => void);
};

/**
 * Bom Time's service worker (docs/adr/0012): network first for everything, so an online page
 * never comes from a cache and Updates work as before (docs/adr/0008). Only when the network
 * fails does it answer: a page load with the offline page, a script or style of that page, and
 * a Local Copy's thumbnail and Cover (cached by the app when the copy is kept).
 *
 * - Registered as /sw?build=<deployment ID>: each build installs anew, caches its own page, and
 *   on taking over drops the last build's (the thumbnails stay with their Local Copies).
 * - It caches the offline page and every file it can load: Next's hashed files, as the HTML
 *   ("/_next/static/…") and the scripts ("static/chunks/…") name them, followed through each
 *   script and style, so a player loaded later (shaka) is there too.
 * - A download link (/api/…) is a page load too; the browser streams it, not the worker.
 * - It matches with ignoreVary: the browser asks with other headers than the worker cached with.
 *
 * /sw serves it as text (`toString`), so it uses nothing from outside its own body but the
 * scope it is handed and the language's own globals.
 */
export const serviceWorker = (scope: WorkerScope) => {
  const pageCache = `offline-${String(new URL(scope.location.href).searchParams.get("build"))}`;
  const offline = "/offline";
  const asset = /(?:\/_next\/)?static\/(?:chunks|css|media)\/[\w./-]+?\.(?:js|css|woff2|svg|png)/g;
  const assetsIn = (text: string) =>
    [...text.matchAll(asset)].map(([path]) => path.replace(/^\/?(_next\/)?/, "/_next/"));
  // Caches one file; a script or style hands back the files it names in turn
  const cacheFile = async (cache: Cache, path: string) => {
    const response = await scope.fetch(path);
    if (!response.ok) return [];
    await cache.put(path, response.clone());
    return /\.(?:js|css)$/.test(path) ? assetsIn(await response.text()) : [];
  };
  const precache = async () => {
    const cache = await scope.caches.open(pageCache);
    const page = await scope.fetch(offline, { cache: "no-store" });
    if (!page.ok) throw new Error(`The offline page answered ${String(page.status)}`);
    await cache.put(offline, page.clone());
    const seen = new Set<string>();
    const queue = assetsIn(await page.text());
    for (let path = queue.pop(); path !== undefined; path = queue.pop()) {
      if (!seen.has(path)) queue.push(...(await cacheFile(cache, path)));
      seen.add(path);
    }
  };
  const fromCache = (request: Request | string, cacheName: string) =>
    scope.caches
      .match(request, { cacheName, ignoreVary: true })
      .then((cached) => cached ?? Response.error());
  // What answers a request when the network fails, or null to leave it to the browser
  const fallback = (request: Request) => {
    const { pathname } = new URL(request.url);
    if (request.method !== "GET") return null;
    if (request.mode === "navigate" && !pathname.startsWith("/api/"))
      return () => fromCache(offline, pageCache);
    if (pathname.startsWith("/_next/static/")) return () => fromCache(pathname, pageCache);
    if (pathname.startsWith("/api/music/stream/vi/") || pathname.startsWith("/api/music/cover/"))
      return () => fromCache(request, "thumbnails");
    return null;
  };
  const dropOldPages = async () => {
    const keys = await scope.caches.keys();
    const old = keys.filter((key) => key.startsWith("offline-") && key !== pageCache);
    await Promise.all(old.map((key) => scope.caches.delete(key)));
    await scope.clients.claim();
  };
  scope.addEventListener("install", (event) => {
    event.waitUntil(precache().then(() => scope.skipWaiting()));
  });
  scope.addEventListener("activate", (event) => {
    event.waitUntil(dropOldPages());
  });
  scope.addEventListener("fetch", (event) => {
    const answer = fallback(event.request);
    if (answer) event.respondWith(scope.fetch(event.request).catch(answer));
  });
};
