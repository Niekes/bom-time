import { and, asc, eq } from "drizzle-orm";

import type { FolderMoveInput, NewFolderInput } from "@/features/music/api/folder-input";
import type { Filed, Folder } from "@/features/music/types/folder";
import { isInside } from "@/features/music/utils/folder-tree";
import { db } from "@/lib/db/drizzle";
import { folders, savedPlaylists, savedVideos } from "@/lib/db/schema";

const NOT_FOUND = { ok: false, error: "not-found" } as const;
const OK = { ok: true } as const;

/** Every Folder of the user, by name; the app builds the tree from their parents. */
export const listFolders = async (userId: string): Promise<Folder[]> =>
  db
    .select({ id: folders.id, name: folders.name, parentId: folders.parentId })
    .from(folders)
    .where(eq(folders.userId, userId))
    .orderBy(asc(folders.name));

const ownsFolder = async (userId: string, id: string) => {
  const [row] = await db
    .select({ id: folders.id })
    .from(folders)
    .where(and(eq(folders.userId, userId), eq(folders.id, id)));
  return row !== undefined;
};

/** Makes a Folder at the top of the user's Library or inside one of their own folders. */
export const createFolder = async (userId: string, { name, parentId }: NewFolderInput) => {
  if (parentId && !(await ownsFolder(userId, parentId))) return NOT_FOUND;
  const [created] = await db
    .insert(folders)
    .values({ userId, name, parentId })
    .returning({ id: folders.id });
  return { ok: true, id: (created as { id: string }).id } as const;
};

/** Puts the user's Saved Playlist into one of their Folders, or at the top for null. */
export const filePlaylist = async (userId: string, playlistId: string, { folderId }: Filed) => {
  if (folderId && !(await ownsFolder(userId, folderId))) return NOT_FOUND;
  const filed = await db
    .update(savedPlaylists)
    .set({ folderId })
    .where(and(eq(savedPlaylists.userId, userId), eq(savedPlaylists.playlistId, playlistId)))
    .returning({ id: savedPlaylists.playlistId });
  return filed.length > 0 ? OK : NOT_FOUND;
};

/** Puts the user's Saved Video into one of their Folders, or at the top for null. */
export const fileVideo = async (userId: string, videoId: string, { folderId }: Filed) => {
  if (folderId && !(await ownsFolder(userId, folderId))) return NOT_FOUND;
  const filed = await db
    .update(savedVideos)
    .set({ folderId })
    .where(and(eq(savedVideos.userId, userId), eq(savedVideos.videoId, videoId)))
    .returning({ id: savedVideos.videoId });
  return filed.length > 0 ? OK : NOT_FOUND;
};

// shortcut: loads all of the user's folders to walk the tree, fine for two people's Libraries; use a recursive query if one holds thousands
const listTree = async (userId: string) =>
  db
    .select({ id: folders.id, parentId: folders.parentId })
    .from(folders)
    .where(eq(folders.userId, userId));

/**
 * Moves the user's Folder to the top, or into another of their own folders, never into itself or
 * one of its own sub-folders.
 */
export const moveFolder = async (userId: string, id: string, { parentId }: FolderMoveInput) => {
  if (parentId) {
    const tree = await listTree(userId);
    if (!tree.some((node) => node.id === parentId)) return NOT_FOUND;
    if (isInside(tree, parentId, id)) return { ok: false, error: "cycle" } as const;
  }
  const changed = await db
    .update(folders)
    .set({ parentId })
    .where(and(eq(folders.userId, userId), eq(folders.id, id)))
    .returning({ id: folders.id });
  return changed.length > 0 ? OK : NOT_FOUND;
};

/**
 * Deletes the user's Folder. What it held (folders, Saved Playlists, Saved Videos) moves up into
 * its parent, or to the top of the Library; nothing is unsaved (glossary: Folder).
 */
export const deleteFolder = async (userId: string, id: string) =>
  db.transaction(async (tx) => {
    const [folder] = await tx
      .select({ parentId: folders.parentId })
      .from(folders)
      .where(and(eq(folders.userId, userId), eq(folders.id, id)));
    if (!folder) return NOT_FOUND;
    const up = folder.parentId;
    await tx
      .update(folders)
      .set({ parentId: up })
      .where(and(eq(folders.userId, userId), eq(folders.parentId, id)));
    await tx
      .update(savedPlaylists)
      .set({ folderId: up })
      .where(and(eq(savedPlaylists.userId, userId), eq(savedPlaylists.folderId, id)));
    await tx
      .update(savedVideos)
      .set({ folderId: up })
      .where(and(eq(savedVideos.userId, userId), eq(savedVideos.folderId, id)));
    await tx.delete(folders).where(eq(folders.id, id));
    return OK;
  });
