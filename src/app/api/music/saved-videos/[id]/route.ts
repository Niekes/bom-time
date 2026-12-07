import { moveInput } from "@/features/music/api/folder-input";
import { videoIdParam } from "@/features/music/api/progress-input";
import { savedVideoInput } from "@/features/music/api/saved-videos-input";
import { fileVideo } from "@/features/music/server/folders";
import { saveVideo, unsaveVideo } from "@/features/music/server/saved-videos";
import { changeBody, deleteRow, forParam, withUser, writeBody } from "@/lib/auth/middleware";

export const PUT = withUser(forParam("id", videoIdParam, writeBody(savedVideoInput, saveVideo)));

export const DELETE = withUser(forParam("id", videoIdParam, deleteRow(unsaveVideo)));

/** Moves the Saved Video into a Folder, or to the top for null. */
export const PATCH = withUser(forParam("id", videoIdParam, changeBody(moveInput, fileVideo)));
