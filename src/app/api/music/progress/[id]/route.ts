import { progressInput, videoIdParam } from "@/features/music/api/progress-input";
import { deleteProgress, saveProgress } from "@/features/music/server/progress";
import { deleteRow, forParam, withUser, writeBody } from "@/lib/auth/middleware";

export const PUT = withUser(forParam("id", videoIdParam, writeBody(progressInput, saveProgress)));

export const DELETE = withUser(forParam("id", videoIdParam, deleteRow(deleteProgress)));
