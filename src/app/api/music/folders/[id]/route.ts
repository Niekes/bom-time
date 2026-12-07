import { folderIdParam, folderMoveInput } from "@/features/music/api/folder-input";
import { deleteFolder, moveFolder } from "@/features/music/server/folders";
import { answer, changeBody, forParam, withUser } from "@/lib/auth/middleware";

export const PATCH = withUser(
  forParam("id", folderIdParam, changeBody(folderMoveInput, moveFolder)),
);

export const DELETE = withUser(
  forParam("id", folderIdParam, async (_request, userId, id) =>
    answer(await deleteFolder(userId, id)),
  ),
);
