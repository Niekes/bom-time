import { describe, expect, it } from "vite-plus/test";

import { folderPaths, isInside } from "@/features/music/utils/folder-tree";

const TREE = [
  { id: "a", name: "Chill", parentId: null },
  { id: "b", name: "Deep", parentId: "a" },
  { id: "c", name: "Night", parentId: "b" },
  { id: "d", name: "Party", parentId: null },
];

describe("isInside", () => {
  it("finds a folder itself and everything below it, nothing beside or above", () => {
    expect(isInside(TREE, "a", "a")).toBe(true);
    expect(isInside(TREE, "c", "a")).toBe(true);
    expect(isInside(TREE, "a", "c")).toBe(false);
    expect(isInside(TREE, "d", "a")).toBe(false);
    expect(isInside(TREE, null, "a")).toBe(false);
  });

  it("ends on a loop in the data instead of hanging", () => {
    const loop = [
      { id: "x", parentId: "y" },
      { id: "y", parentId: "x" },
    ];
    expect(isInside(loop, "x", "z")).toBe(false);
  });
});

describe("folderPaths", () => {
  it("names each folder after its parents", () => {
    expect(folderPaths(TREE)).toEqual(
      new Map([
        ["a", "Chill"],
        ["b", "Chill / Deep"],
        ["c", "Chill / Deep / Night"],
        ["d", "Party"],
      ]),
    );
  });
});
