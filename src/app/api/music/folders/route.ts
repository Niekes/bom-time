import { NextResponse } from "next/server";

import { newFolderInput } from "@/features/music/api/folder-input";
import { createFolder, listFolders } from "@/features/music/server/folders";
import { parseBody, withUser } from "@/lib/auth/middleware";

/** The signed-in user's Folders, by name. */
export const GET = withUser(async (_request: Request, _ctx, user) =>
  NextResponse.json(await listFolders(user.id)),
);

/** Makes a Folder; answers with its id. */
export const POST = withUser(async (request: Request, _ctx, user) => {
  const body = await parseBody(request, newFolderInput);
  if (!body.ok) return body.response;
  const result = await createFolder(user.id, body.data);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 404 });
  return NextResponse.json({ id: result.id }, { status: 201 });
});
