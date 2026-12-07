import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = await vi.hoisted(async () => (await import("@/lib/db/test-db")).createDbMock());

vi.mock("@/lib/db/drizzle", () => ({
  db: new Proxy(mocks.chain, {
    get: (chain, prop) =>
      prop === "transaction"
        ? (run: (tx: unknown) => unknown) => run(mocks.chain)
        : (chain as Record<string | symbol, unknown>)[prop],
  }),
}));

const { createFolder, deleteFolder, filePlaylist, fileVideo, listFolders, moveFolder } =
  await import("./folders");

const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
const C = "00000000-0000-4000-8000-00000000000c";
// The user's folders: A at the top, B in A, C in B
const TREE = [
  { id: A, parentId: null },
  { id: B, parentId: A },
  { id: C, parentId: B },
];
const methods = () => mocks.calls.map((call) => call.method);

beforeEach(() => {
  mocks.reset();
});

describe("moveFolder", () => {
  it("refuses to move a folder into itself or one of its own sub-folders", async () => {
    mocks.results.push(TREE, TREE);

    expect(await moveFolder("u1", A, { parentId: A })).toEqual({ ok: false, error: "cycle" });
    expect(await moveFolder("u1", A, { parentId: C })).toEqual({ ok: false, error: "cycle" });
    expect(methods()).not.toContain("update");
  });
});

describe("moveFolder: ownership", () => {
  it("moves only into one of the user's own folders", async () => {
    mocks.results.push(TREE);

    expect(await moveFolder("u1", C, { parentId: "00000000-0000-4000-8000-0000000000ff" })).toEqual(
      { ok: false, error: "not-found" },
    );
    expect(methods()).not.toContain("update");
  });

  it("moves nothing that is not the user's", async () => {
    mocks.results.push([]);

    expect(await moveFolder("u1", A, { parentId: null })).toEqual({
      ok: false,
      error: "not-found",
    });
  });

  it("moves a folder up to the top, or into another of the user's folders", async () => {
    mocks.results.push([{ id: C }], TREE, [{ id: C }]);

    expect(await moveFolder("u1", C, { parentId: null })).toEqual({ ok: true });
    expect(await moveFolder("u1", C, { parentId: A })).toEqual({ ok: true });
    expect(mocks.calls.filter((call) => call.method === "set").map((call) => call.args[0])).toEqual(
      [{ parentId: null }, { parentId: A }],
    );
  });
});

describe("deleteFolder", () => {
  it("moves what the folder held up into its parent, then deletes it", async () => {
    mocks.results.push([{ parentId: A }]);

    expect(await deleteFolder("u1", B)).toEqual({ ok: true });
    expect(mocks.calls.filter((call) => call.method === "set").map((call) => call.args[0])).toEqual(
      [{ parentId: A }, { folderId: A }, { folderId: A }],
    );
    expect(methods().at(-2)).toBe("delete");
  });

  it("deletes nothing that is not the user's", async () => {
    mocks.results.push([]);

    expect(await deleteFolder("u1", B)).toEqual({ ok: false, error: "not-found" });
    expect(methods()).not.toContain("delete");
    expect(methods()).not.toContain("update");
  });
});

describe("listFolders and createFolder", () => {
  it("lists the user's folders by name", async () => {
    mocks.results.push([{ id: A, name: "Chill", parentId: null }]);

    expect(await listFolders("u1")).toEqual([{ id: A, name: "Chill", parentId: null }]);
    expect(methods()).toEqual(["select", "from", "where", "orderBy"]);
  });

  it("makes a folder at the top, or inside one of the user's own", async () => {
    mocks.results.push([{ id: B }], [{ id: A }], [{ id: C }]);

    expect(await createFolder("u1", { name: "Chill", parentId: null })).toEqual({
      ok: true,
      id: B,
    });
    expect(await createFolder("u1", { name: "Deep", parentId: A })).toEqual({ ok: true, id: C });
    expect(mocks.calls.filter((call) => call.method === "values").map((c) => c.args[0])).toEqual([
      { userId: "u1", name: "Chill", parentId: null },
      { userId: "u1", name: "Deep", parentId: A },
    ]);
  });

  it("makes none inside another user's folder", async () => {
    mocks.results.push([]);

    expect(await createFolder("u1", { name: "Deep", parentId: A })).toEqual({
      ok: false,
      error: "not-found",
    });
    expect(methods()).not.toContain("insert");
  });
});

describe("filing saved items", () => {
  it("puts a Saved Playlist or Saved Video into the user's folder, or at the top", async () => {
    mocks.results.push([{ id: A }], [{ id: "PL1" }], [{ id: "dQw4w9WgXcQ" }]);

    expect(await filePlaylist("u1", "PL1", { folderId: A })).toEqual({ ok: true });
    expect(await fileVideo("u1", "dQw4w9WgXcQ", { folderId: null })).toEqual({ ok: true });
    expect(mocks.calls.filter((call) => call.method === "set").map((c) => c.args[0])).toEqual([
      { folderId: A },
      { folderId: null },
    ]);
  });

  it("files nothing into another user's folder, nor an item the user did not save", async () => {
    const notFound = { ok: false, error: "not-found" };
    mocks.results.push([], [], [{ id: A }], [], []);

    expect(await fileVideo("u1", "dQw4w9WgXcQ", { folderId: A })).toEqual(notFound);
    expect(await filePlaylist("u1", "PL1", { folderId: A })).toEqual(notFound);
    expect(await fileVideo("u1", "dQw4w9WgXcQ", { folderId: A })).toEqual(notFound);
    expect(await filePlaylist("u1", "PL1", { folderId: null })).toEqual(notFound);
  });
});
