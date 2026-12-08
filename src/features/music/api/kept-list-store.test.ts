import { describe, expect, it, vi } from "vite-plus/test";

import {
  markPlaying,
  playingCopy,
  readKeptLists,
  writeKeptLists,
} from "@/features/music/api/kept-list-store";

// The storage's top folder in memory, as the origin private file system holds it
const files = new Map<string, string>();
const root = {
  getFileHandle: (name: string, { create = false } = {}) =>
    files.has(name) || create
      ? Promise.resolve({
          getFile: () => Promise.resolve(new File([files.get(name) ?? ""], name)),
          createWritable: () =>
            Promise.resolve({
              write: (text: string) => {
                files.set(name, text);
                return Promise.resolve();
              },
              close: () => Promise.resolve(),
            }),
        })
      : Promise.reject(new DOMException("", "NotFoundError")),
};
vi.stubGlobal("navigator", { storage: { getDirectory: () => Promise.resolve(root) } });

describe("the Kept Lists on the phone", () => {
  it("reads none before the first, then what was written last", async () => {
    expect(await readKeptLists()).toEqual([]);

    await writeKeptLists([{ id: "PL1", userId: null, videoIds: ["a"] }]);

    expect(await readKeptLists()).toEqual([{ id: "PL1", userId: null, videoIds: ["a"] }]);
  });
});

describe("markPlaying", () => {
  it("notes the video playing from its Local Copy, and none", () => {
    markPlaying("a");
    expect(playingCopy()).toBe("a");
    markPlaying(null);
    expect(playingCopy()).toBeNull();
  });
});
