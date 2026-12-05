import { videoIdParam } from "@/features/music/api/progress-input";
import { watchLaterInput } from "@/features/music/api/watch-later-input";
import { addToWatchLater, removeFromWatchLater } from "@/features/music/server/watch-later";
import { deleteRow, forParam, withUser, writeBody } from "@/lib/auth/middleware";

export const PUT = withUser(
  forParam("id", videoIdParam, writeBody(watchLaterInput, addToWatchLater)),
);

export const DELETE = withUser(forParam("id", videoIdParam, deleteRow(removeFromWatchLater)));
