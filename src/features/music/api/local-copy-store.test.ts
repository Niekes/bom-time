import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import {
  deleteLocalCopy,
  listLocalCopies,
  playableCopy,
  transfer,
} from "@/features/music/api/local-copy-store";
import type { WritePiece } from "@/features/music/api/local-copy-worker";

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
vi.stubGlobal("navigator", {
  storage: {
    getDirectory: () => Promise.resolve({ getDirectoryHandle: () => Promise.resolve(dir) }),
    estimate,
    persist,
  },
});
const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);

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
    expect(await listLocalCopies()).toEqual([{ ...META, stored: 3, size: 3 }]);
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

  it("fails when the server cannot build the file", async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json({ error: "Not built" }, { status: 404 }))
      .mockResolvedValueOnce(Response.json({ state: "failed" }))
      .mockResolvedValueOnce(Response.json({ video: null, audio: null }));

    expect(await run().result).toBe("failed");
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

describe("playableCopy", () => {
  const keep = async (kind: "audio" | "video", body: string, total: number) => {
    fetchMock.mockReturnValueOnce(part(body, 0, total));
    await transfer({ ...META, kind }, () => {}, new AbortController().signal).catch(() => {});
  };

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
    expect(await listLocalCopies()).toEqual([{ ...META, stored: 0, size: 3 }]);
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
