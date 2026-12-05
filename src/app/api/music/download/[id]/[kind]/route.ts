import { NextResponse } from "next/server";

import { type DownloadKind, downloadKind } from "@/features/music/api/download-input";
import { videoIdParam } from "@/features/music/api/progress-input";
import { serveDownload, startDownload } from "@/features/music/server/download";
import { parseInput, withUser } from "@/lib/auth/middleware";

type Ctx = { params: Promise<{ id: string; kind: string }> };

// Checks both params, then runs the handler for the checked video and kind; wrap it in withUser
const forDownload =
  (handler: (request: Request, id: string, kind: DownloadKind) => Promise<Response>) =>
  async (request: Request, ctx: Ctx) => {
    const params = await ctx.params;
    const id = parseInput(params.id, videoIdParam);
    if (!id.ok) return id.response;
    const kind = parseInput(params.kind, downloadKind);
    if (!kind.ok) return kind.response;
    return handler(request, id.data, kind.data);
  };

/** Starts building the Download on the server. */
export const PUT = withUser(
  forDownload(async (_request, id, kind) =>
    NextResponse.json({ state: await startDownload(id, kind) }),
  ),
);

/** The built Download, as a file to save. */
export const GET = withUser(forDownload(serveDownload));
