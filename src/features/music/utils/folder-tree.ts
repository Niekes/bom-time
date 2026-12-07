import type { Folder } from "@/features/music/types/folder";

type Node = Pick<Folder, "id" | "parentId">;

/** Whether `id` is `ancestor` or sits somewhere inside it. */
export const isInside = (tree: Node[], id: string | null, ancestor: string) => {
  const parents = new Map(tree.map((node) => [node.id, node.parentId]));
  // Bounded by the tree's size, so a loop in the data cannot hang the walk
  for (let at = id, steps = 0; at && steps <= tree.length; at = parents.get(at) ?? null, steps++) {
    if (at === ancestor) return true;
  }
  return false;
};

/** Each Folder's name after its parents' ("Chill / Deep"), to pick one from a flat list. */
export const folderPaths = (folders: Folder[]) => {
  const byId = new Map(folders.map((folder) => [folder.id, folder]));
  const path = (folder: Folder, depth: number): string => {
    const parent = folder.parentId ? byId.get(folder.parentId) : undefined;
    return parent && depth < folders.length
      ? `${path(parent, depth + 1)} / ${folder.name}`
      : folder.name;
  };
  return new Map(folders.map((folder) => [folder.id, path(folder, 0)]));
};
