import { videoIdParam } from "@/features/music/api/progress-input";
import { savedVideoInput } from "@/features/music/api/saved-videos-input";
import { saveVideo, unsaveVideo } from "@/features/music/server/saved-videos";
import { deleteRow, forParam, withUser, writeBody } from "@/lib/auth/middleware";

export const PUT = withUser(forParam("id", videoIdParam, writeBody(savedVideoInput, saveVideo)));

export const DELETE = withUser(forParam("id", videoIdParam, deleteRow(unsaveVideo)));
