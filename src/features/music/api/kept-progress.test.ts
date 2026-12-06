import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { keepProgress, keptProgress, sendKeptProgress } from "@/features/music/api/kept-progress";

// An in-memory folder of the app's private storage
const files = new Map<string, string>();
const dir = {
  getFileHandle: (name: string, { create = false } = {}) =>
    !files.has(name) && !create
      ? Promise.reject(new DOMException("", "NotFoundError"))
      : Promise.resolve({
          getFile: () => Promise.resolve(new File([files.get(name) ?? ""], name)),
          createWritable: () =>
            Promise.resolve({
              write: (text: string) => {
                files.set(name, text);
                return Promise.resolve();
              },
              close: () => Promise.resolve(),
            }),
        }),
  removeEntry: (name: string) => {
    files.delete(name);
    return Promise.resolve();
  },
  keys: () => files.keys(),
};
vi.stubGlobal("navigator", {
  storage: {
    getDirectory: () => Promise.resolve({ getDirectoryHandle: () => Promise.resolve(dir) }),
  },
});
const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);
const answer = (status: number) => {
  fetchMock.mockImplementation(() => Promise.resolve(Response.json({}, { status })));
};

const PROGRESS = { position: 61, duration: 212, title: "Song", author: "Rick", authorId: "UCrick" };

afterEach(() => {
  files.clear();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("Progress kept Offline", () => {
  it("is kept on the phone by video, stamped, and handed to the server once it arrives", async () => {
    vi.useFakeTimers({ now: 1_000 });
    await keepProgress("dQw4w9WgXcQ", PROGRESS);

    expect(await keptProgress("dQw4w9WgXcQ")).toEqual({ ...PROGRESS, at: 1_000 });
    expect(await keptProgress("other")).toBeNull();

    // No network, then nobody signed in: it waits
    fetchMock.mockRejectedValue(new TypeError("offline"));
    await sendKeptProgress();
    answer(401);
    await sendKeptProgress();
    expect(await keptProgress("dQw4w9WgXcQ")).not.toBeNull();

    answer(200);
    await sendKeptProgress();
    expect(await keptProgress("dQw4w9WgXcQ")).toBeNull();
    expect(fetchMock).toHaveBeenLastCalledWith(
      "/api/music/progress/dQw4w9WgXcQ",
      expect.objectContaining({ method: "PUT", body: JSON.stringify({ ...PROGRESS, at: 1_000 }) }),
    );
  });

  it("is dropped when the server refuses it, and skips an emptied file", async () => {
    await keepProgress("dQw4w9WgXcQ", PROGRESS);
    files.set("broken", "null");
    answer(400);

    await sendKeptProgress();

    expect([...files.keys()]).toEqual(["broken"]);
  });
});
