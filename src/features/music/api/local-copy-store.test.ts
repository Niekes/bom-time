import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import {
  allFit,
  completeLocalCopies,
  deleteLocalCopy,
  listLocalCopies,
  localPlaying,
  planLocalCopies,
  playableCopy,
  transfer,
} from "@/features/music/api/local-copy-store";
import type { WritePiece } from "@/features/music/api/local-copy-worker";
import { LOCAL_LIST } from "@/features/music/utils/offline";

// The worker's global scope, before the worker module registers its handler on it
const worker = vi.hoisted(() => {
  const scope: { onmessage?: (event: { data: unknown; ports: MessagePort[] }) => void } = {};
  Object.assign(globalThis, { self: scope });
  return scope;
});
await import("@/features/music/api/local-copy-worker");
// A Web Worker that runs the worker module in this thread
// `crash` makes it fail as a worker that never loaded; `started` counts the workers
let crash = false;
const started = vi.fn<() => void>();
vi.stubGlobal(
  "Worker",
  class extends EventTarget {
    constructor() {
      super();
      started();
    }
    postMessage(data: WritePiece, ports: MessagePort[]) {
      if (crash) this.dispatchEvent(new Event("error"));
      else worker.onmessage?.({ data, ports });
    }
  },
);

// An in-memory origin private file system: one folder of files. Records are written through
// createWritable, the copies through the worker's sync access; `locked` files refuse both
const files = new Map<string, Blob>();
const locked = new Set<string>();
const refuse = () => Promise.reject(new DOMException("locked", "NoModificationAllowedError"));
// Reads of a file being written fail too, but only while the test says so
let lockedReads = false;
const fileHandle = (name: string) => ({
  getFile: () =>
    lockedReads && locked.has(name)
      ? refuse()
      : Promise.resolve(new File([files.get(name) ?? new Blob()], name)),
  createWritable: () => {
    let content = new Blob();
    return Promise.resolve({
      write: (text: string) => {
        content = new Blob([text]);
        return Promise.resolve();
      },
      close: () => {
        files.set(name, content);
        return Promise.resolve();
      },
    });
  },
  createSyncAccessHandle: () => {
    if (locked.has(name)) return refuse();
    let content = files.get(name) ?? new Blob();
    return Promise.resolve({
      truncate: (size: number) => {
        content = content.slice(0, size);
      },
      write: (bytes: Uint8Array<ArrayBuffer>, { at }: { at: number }) => {
        content = new Blob([content.slice(0, at), bytes]);
        return bytes.length;
      },
      flush: () => {
        files.set(name, content);
      },
      close: () => {},
    });
  },
});
const dir = {
  getFileHandle: (name: string, { create = false } = {}) => {
    if (!files.has(name) && !create) return Promise.reject(new DOMException("", "NotFoundError"));
    if (!files.has(name)) files.set(name, new Blob());
    return Promise.resolve(fileHandle(name));
  },
  removeEntry: (name: string) =>
    files.delete(name) ? Promise.resolve() : Promise.reject(new DOMException("", "NotFoundError")),
  // A plain iterator: for await takes it as well
  keys: () => files.keys(),
};
const estimate = vi.fn<() => Promise<StorageEstimate>>();
const persist = vi.fn<() => Promise<boolean>>(() => Promise.resolve(true));
const network = { onLine: true };
const navigatorStub = {
  get onLine() {
    return network.onLine;
  },
  storage: {
    getDirectory: () => Promise.resolve({ getDirectoryHandle: () => Promise.resolve(dir) }),
    estimate,
    persist,
  },
};
vi.stubGlobal("navigator", navigatorStub);
const fetchMock = vi.fn<typeof fetch>();
// What Playing says about the video, asked once per copy for what Offline needs
const SEGMENT = { id: "s1", category: "sponsor", start: 1, end: 2 };
const playingMock = vi.fn<typeof fetch>(() =>
  Promise.resolve(
    Response.json({ ok: true, video: { authorId: "UCrick" }, segments: [SEGMENT], list: null }),
  ),
);
const fetchStub = (input: string, init?: RequestInit) =>
  input.startsWith("/api/music/playing") ? playingMock(input, init) : fetchMock(input, init);
vi.stubGlobal("fetch", fetchStub);

const META = {
  videoId: "dQw4w9WgXcQ",
  kind: "audio" as const,
  title: "Song",
  author: "Rick",
  lengthSeconds: 212,
};
const URL_AUDIO = "/api/music/download/dQw4w9WgXcQ/audio";

// The server's answer to a Range request on a file of `total` bytes
const part = (body: string, from: number, total: number, etag = '"a"') =>
  Promise.resolve(
    new Response(body, {
      status: 206,
      headers: {
        etag,
        "content-range": `bytes ${String(from)}-${String(from + body.length - 1)}/${String(total)}`,
      },
    }),
  );
const run = (signal = new AbortController().signal) => {
  const progress = vi.fn<(stored: number, size: number | null) => void>();
  return { progress, result: transfer(META, progress, signal) };
};
const text = (name: string) => files.get(name)?.text();

beforeEach(() => {
  estimate.mockResolvedValue({ quota: 1e9, usage: 0 });
});

afterEach(() => {
  files.clear();
  locked.clear();
  lockedReads = false;
  crash = false;
  network.onLine = true;
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe("transfer", () => {
  it("copies the server's file in chunks and lists it as finished", async () => {
    fetchMock.mockReturnValueOnce(part("abc", 0, 3));

    const { progress, result } = run();

    expect(await result).toBe("done");
    expect(await text("dQw4w9WgXcQ-audio.data")).toBe("abc");
    expect(progress).toHaveBeenLastCalledWith(3, 3);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(URL_AUDIO);
    expect(fetchMock.mock.calls[0]?.[1]?.headers).toEqual({ range: "bytes=0-7999999" });
    expect(persist).toHaveBeenCalled();
    expect(await listLocalCopies()).toEqual([
      { ...META, authorId: "UCrick", segments: [SEGMENT], stored: 3, size: 3 },
    ]);
  });

  it("goes on where it stopped, if the server's file is still the same", async () => {
    fetchMock.mockReturnValueOnce(part("ab", 0, 4)).mockRejectedValueOnce(new TypeError("offline"));
    await expect(run().result).rejects.toThrow("offline");

    fetchMock.mockReturnValueOnce(part("cd", 2, 4));
    expect(await run().result).toBe("done");

    expect(await text("dQw4w9WgXcQ-audio.data")).toBe("abcd");
    expect(fetchMock.mock.lastCall?.[1]?.headers).toEqual({
      range: "bytes=2-8000001",
      "if-range": '"a"',
    });
  });

  it("starts over when the server built its file anew", async () => {
    fetchMock.mockReturnValueOnce(part("ab", 0, 4)).mockRejectedValueOnce(new TypeError("offline"));
    await expect(run().result).rejects.toThrow("offline");

    fetchMock
      .mockResolvedValueOnce(new Response("xyz", { status: 200, headers: { etag: '"b"' } }))
      .mockReturnValueOnce(part("xyz", 0, 3, '"b"'));
    expect(await run().result).toBe("done");

    expect(await text("dQw4w9WgXcQ-audio.data")).toBe("xyz");
  });
});

describe("transfer, with the server's file missing", () => {
  it("builds the file on the server first when it is not there", async () => {
    vi.useFakeTimers();
    fetchMock
      .mockResolvedValueOnce(Response.json({ error: "Not built" }, { status: 404 }))
      .mockResolvedValueOnce(Response.json({ state: "building" }))
      .mockResolvedValueOnce(Response.json({ video: null, audio: { size: 3, state: "building" } }))
      .mockResolvedValueOnce(Response.json({ video: null, audio: { size: 3, state: "ready" } }))
      .mockReturnValueOnce(part("abc", 0, 3));

    const { result } = run();
    await vi.advanceTimersByTimeAsync(3000);

    expect(await result).toBe("done");
    expect(fetchMock).toHaveBeenCalledWith(URL_AUDIO, { method: "PUT" });
  });

  it("ends as unavailable when the server cannot build the file", async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json({ error: "Not built" }, { status: 404 }))
      .mockResolvedValueOnce(Response.json({ state: "failed" }))
      .mockResolvedValueOnce(Response.json({ video: null, audio: null }));

    expect(await run().result).toBe("unavailable");
  });

  it("stops waiting for the build when cancelled", async () => {
    vi.useFakeTimers();
    fetchMock
      .mockResolvedValueOnce(Response.json({ error: "Not built" }, { status: 404 }))
      .mockResolvedValueOnce(Response.json({ state: "building" }))
      .mockResolvedValueOnce(Response.json({ video: null, audio: { size: 3, state: "building" } }));
    const controller = new AbortController();

    const caught = run(controller.signal).result.catch((error: unknown) => error);
    controller.abort(new Error("cancelled"));
    await vi.advanceTimersByTimeAsync(3000);

    expect(await caught).toEqual(new Error("cancelled"));
  });

  it("fails on any other answer", async () => {
    fetchMock.mockResolvedValueOnce(new Response("abc", { status: 200 }));

    expect(await run().result).toBe("failed");
  });
});

describe("transfer, with little room", () => {
  it("refuses a file that does not fit on the phone", async () => {
    estimate.mockResolvedValueOnce({ quota: 10, usage: 8 });
    fetchMock.mockReturnValueOnce(part("abc", 0, 3));

    expect(await run().result).toBe("no-space");
    expect(await text("dQw4w9WgXcQ-audio.data")).toBe("");
  });

  it("takes a missing estimate as no room", async () => {
    estimate.mockResolvedValueOnce({});
    fetchMock.mockReturnValueOnce(part("abc", 0, 3));

    expect(await run().result).toBe("no-space");
  });
});

const keep = async (kind: "audio" | "video", body: string, total: number, meta = META) => {
  fetchMock.mockReturnValueOnce(part(body, 0, total));
  await transfer({ ...meta, kind }, () => {}, new AbortController().signal).catch(() => {});
};

describe("allFit", () => {
  it("adds up the sizes the server reports, a missing one as none", async () => {
    estimate.mockResolvedValue({ quota: 100, usage: 40 });
    fetchMock
      .mockResolvedValueOnce(Response.json({ audio: { size: 30, state: "none" }, video: null }))
      .mockResolvedValueOnce(Response.json({ audio: null, video: null }))
      .mockResolvedValueOnce(Response.json({ audio: { size: 61, state: "none" }, video: null }));
    const two = { ...META, kind: "audio" as const, videoId: "oHg5SJYRHA0" };
    const audio = { ...META, kind: "audio" as const };

    expect(await allFit([audio, two])).toBe(true);
    expect(await allFit([audio])).toBe(false);
    expect(fetchMock).toHaveBeenCalledWith("/api/music/download/dQw4w9WgXcQ", undefined);
  });
});

describe("playableCopy", () => {
  it("plays the picture copy, and in Audio-only mode the sound copy first", async () => {
    await keep("video", "v", 1);
    await keep("audio", "a", 1);

    expect((await playableCopy(META.videoId, false))?.type).toBe("video/mp4");
    expect(await (await playableCopy(META.videoId, true))?.file.text()).toBe("a");
  });

  it("plays the picture copy's sound when there is no sound copy", async () => {
    await keep("video", "v", 1);

    expect((await playableCopy(META.videoId, true))?.type).toBe("video/mp4");
  });

  it("plays the sound copy Offline when there is no picture copy, but streams the picture online", async () => {
    await keep("audio", "a", 1);

    expect(await playableCopy(META.videoId, false)).toBeNull();
    network.onLine = false;
    expect((await playableCopy(META.videoId, false))?.type).toBe("audio/mp4");
  });

  it("streams when the copy is unfinished or missing", async () => {
    await keep("audio", "a", 2);

    expect(await playableCopy(META.videoId, true)).toBeNull();
    expect(await playableCopy("other", false)).toBeNull();
  });
});

describe("deleteLocalCopy", () => {
  it("removes the copy and its record, even half a copy", async () => {
    fetchMock.mockReturnValueOnce(part("ab", 0, 4)).mockRejectedValueOnce(new TypeError("offline"));
    await transfer(META, () => {}, new AbortController().signal).catch(() => {});

    await deleteLocalCopy(META);
    await deleteLocalCopy(META);

    expect(await listLocalCopies()).toEqual([]);
  });
});

describe("transfer, when the phone cannot write", () => {
  it("fails with the writer's error, and lists a locked copy as empty", async () => {
    fetchMock.mockReturnValueOnce(part("abc", 0, 3));
    files.set("dQw4w9WgXcQ-audio.data", new Blob());
    locked.add("dQw4w9WgXcQ-audio.data");
    await expect(run().result).rejects.toThrow("NoModificationAllowedError: locked");

    lockedReads = true;
    expect(await listLocalCopies()).toEqual([
      { ...META, authorId: "UCrick", segments: [SEGMENT], stored: 0, size: 3 },
    ]);
  });
});

describe("transfer, when the writer fails", () => {
  it("fails instead of waiting forever, and starts a new writer next time", async () => {
    crash = true;
    fetchMock.mockReturnValueOnce(part("abc", 0, 3));
    await expect(run().result).rejects.toThrow("The writer stopped");
    const before = started.mock.calls.length;

    crash = false;
    fetchMock.mockReturnValueOnce(part("abc", 0, 3));
    expect(await run().result).toBe("done");
    expect(started.mock.calls.length).toBe(before + 1);
  });
});

describe("localPlaying", () => {
  it("plays a finished copy from what is kept with it, through the phone's copies by title", async () => {
    await keep("video", "v", 1);
    await keep("audio", "a", 1);
    await keep("audio", "a", 1, { ...META, videoId: "aaaaaaaaaaa", title: "Another" });
    await keep("audio", "a", 2, { ...META, videoId: "bbbbbbbbbbb", title: "Half" });

    const playing = await localPlaying(META.videoId, LOCAL_LIST);

    expect(playing).toMatchObject({
      ok: true,
      local: true,
      video: { videoId: META.videoId, title: "Song", author: "Rick", authorId: "UCrick" },
      segments: [SEGMENT],
      list: { id: LOCAL_LIST, shuffles: false },
    });
    expect(playing?.list?.videos.map((video) => video.videoId)).toEqual([
      "aaaaaaaaaaa",
      META.videoId,
    ]);
    expect((await localPlaying(META.videoId, "WL"))?.list).toBeNull();
    expect(await localPlaying("bbbbbbbbbbb", LOCAL_LIST)).toBeNull();
  });

  it("plays a copy kept while Playing was out of reach without channel or segments", async () => {
    playingMock.mockRejectedValueOnce(new TypeError("offline"));
    await keep("audio", "a", 1, { ...META, videoId: "ccccccccccc", title: "Old" });
    expect(await localPlaying("ccccccccccc", null)).toMatchObject({
      video: { authorId: "" },
      segments: [],
    });
  });
});

describe("thumbnails", () => {
  it("keeps a copy's thumbnails and Cover for Offline, and drops them with the video's last copy", async () => {
    const cache = {
      addAll: vi.fn<(urls: string[]) => Promise<void>>(() => Promise.resolve()),
      // A video without a Cover answers 404: the thumbnails are kept all the same
      add: vi.fn<(url: string) => Promise<void>>(() => Promise.reject(new Error("404"))),
      match: vi.fn<(url: string) => Promise<Response | undefined>>(() =>
        Promise.resolve(undefined),
      ),
      delete: vi.fn<(url: string) => Promise<boolean>>(() => Promise.resolve(true)),
    };
    vi.stubGlobal("caches", { open: () => Promise.resolve(cache) });
    const THUMBS = [
      "/api/music/stream/vi/dQw4w9WgXcQ/mqdefault.jpg",
      "/api/music/stream/vi/dQw4w9WgXcQ/hqdefault.jpg",
    ];
    await keep("video", "v", 1);
    await keep("audio", "a", 1);
    expect(cache.addAll).toHaveBeenCalledWith(THUMBS);
    expect(cache.add).toHaveBeenCalledWith("/api/music/cover/dQw4w9WgXcQ");

    await deleteLocalCopy({ ...META, kind: "video" });
    expect(cache.delete).not.toHaveBeenCalled();
    await deleteLocalCopy(META);
    expect(cache.delete.mock.calls.map(([url]) => url)).toEqual([
      ...THUMBS,
      "/api/music/cover/dQw4w9WgXcQ",
    ]);
    vi.unstubAllGlobals();
    vi.stubGlobal("navigator", navigatorStub);
    vi.stubGlobal("fetch", fetchStub);
  });
});

describe("completeLocalCopies", () => {
  it("adds the channel and Skip Segments to a copy kept before, and leaves it while the server is away", async () => {
    files.set(
      "dQw4w9WgXcQ-audio.json",
      new Blob([JSON.stringify({ ...META, size: 1, etag: null })]),
    );
    playingMock.mockRejectedValueOnce(new TypeError("offline"));
    await completeLocalCopies();
    playingMock.mockResolvedValueOnce(Response.json({ ok: false, reason: "unavailable" }));
    await completeLocalCopies();
    expect(await listLocalCopies()).toEqual([{ ...META, stored: 0, size: 1 }]);

    await completeLocalCopies();
    expect(await listLocalCopies()).toEqual([
      { ...META, authorId: "UCrick", segments: [SEGMENT], stored: 0, size: 1 },
    ]);
  });
});

describe("completeLocalCopies: Cover", () => {
  it("asks again for a complete copy's Cover until it is kept", async () => {
    const kept = new Set<string>();
    const cache = {
      add: vi.fn<(url: string) => Promise<void>>(),
      match: vi.fn<(url: string) => Promise<Response | undefined>>((url) =>
        Promise.resolve(kept.has(url) ? new Response() : undefined),
      ),
    };
    vi.stubGlobal("caches", { open: () => Promise.resolve(cache) });
    files.set(
      "dQw4w9WgXcQ-audio.json",
      new Blob([JSON.stringify({ ...META, size: 1, etag: null, segments: [] })]),
    );
    cache.add.mockRejectedValueOnce(new Error("404"));

    await completeLocalCopies();
    await completeLocalCopies();
    kept.add("/api/music/cover/dQw4w9WgXcQ");
    await completeLocalCopies();

    expect(cache.add).toHaveBeenCalledTimes(2);
    vi.unstubAllGlobals();
    vi.stubGlobal("navigator", navigatorStub);
    vi.stubGlobal("fetch", fetchStub);
  });
});

describe("planLocalCopies", () => {
  it("writes an empty entry for each copy without one, and leaves the others", async () => {
    const other = { ...META, videoId: "oHg5SJYRHA0" };
    files.set(
      "dQw4w9WgXcQ-audio.json",
      new Blob([JSON.stringify({ ...META, size: 5, etag: '"a"' })]),
    );

    await planLocalCopies([META, other]);

    expect(await listLocalCopies()).toEqual([
      { ...META, stored: 0, size: 5 },
      { ...other, stored: 0, size: null },
    ]);
  });
});

describe("an unreadable entry", () => {
  it("hides only itself from the list and from completing", async () => {
    files.set("broken-audio.json", new Blob(["{"]));
    files.set(
      "dQw4w9WgXcQ-audio.json",
      new Blob([JSON.stringify({ ...META, size: 1, etag: null })]),
    );

    expect(await listLocalCopies()).toEqual([{ ...META, stored: 0, size: 1 }]);
    await completeLocalCopies();
    expect(playingMock).toHaveBeenCalledOnce();
  });
});
