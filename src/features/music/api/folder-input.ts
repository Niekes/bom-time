import { z } from "zod";

/** A Folder, or the Folder a saved item goes in, by its id; null for the top of the Library. */
export const folderIdParam = z.uuid();
const parentId = folderIdParam.nullable();

const name = z.string().trim().min(1).max(100);

/** A new Folder: its name and where it goes. */
export const newFolderInput = z.object({ name, parentId });

/** Moves a Folder into another one, or to the top. */
export const folderMoveInput = z.object({ parentId });

/** Moves a saved item (a Saved Playlist or Saved Video) into a Folder or to the top. */
export const moveInput = z.object({ folderId: parentId });

export type NewFolderInput = z.infer<typeof newFolderInput>;
export type FolderMoveInput = z.infer<typeof folderMoveInput>;
