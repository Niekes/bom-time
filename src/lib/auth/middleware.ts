import { NextResponse } from "next/server";
import { z } from "zod";

import { getUser } from "@/lib/db/queries";

type SessionUser = NonNullable<Awaited<ReturnType<typeof getUser>>>;

/** Wraps an API route handler so only signed-in users reach it. */
export const withUser = <TCtx, TResponse extends Response>(
  handler: (request: Request, ctx: TCtx, user: SessionUser) => Promise<TResponse>,
) => {
  return async (request: Request, ctx: TCtx) => {
    const user = await getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return handler(request, ctx, user);
  };
};

/** Wraps an API route handler so only signed-in admins reach it. */
export const withAdmin = <TCtx>(
  handler: (request: Request, ctx: TCtx, user: SessionUser) => Promise<NextResponse>,
) =>
  withUser<TCtx, NextResponse>((request, ctx, user) =>
    user.role === "admin"
      ? handler(request, ctx, user)
      : Promise.resolve(NextResponse.json({ error: "Forbidden" }, { status: 403 })),
  );

/** Validates request input (a parsed body, search params); on failure returns the 400 response to send. */
export const parseInput = <T>(
  input: unknown,
  schema: z.ZodType<T>,
): { ok: true; data: T } | { ok: false; response: NextResponse } => {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "Invalid input",
          issues: parsed.error.issues.map((issue) => [...issue.path, issue.message].join(": ")),
        },
        { status: 400 },
      ),
    };
  }
  return { ok: true, data: parsed.data };
};

/** Validates a JSON body; on failure returns the 400 response to send. */
export const parseBody = async <T>(request: Request, schema: z.ZodType<T>) =>
  parseInput(await request.json().catch(() => null), schema);

/** What a route keyed by a URL param does for the checked id; null answers { ok: true }. */
type ParamChange = (request: Request, userId: string, id: string) => Promise<Response | null>;

/**
 * The handler of a route keyed by a URL param ([id], [channelId]): checks the param, then runs
 * the change for the user. Wrap it in withUser.
 */
export const forParam =
  <K extends string>(key: K, schema: z.ZodType<string>, change: ParamChange) =>
  async (request: Request, ctx: { params: Promise<Record<K, string>> }, user: { id: string }) => {
    const id = parseInput((await ctx.params)[key], schema);
    if (!id.ok) return id.response;
    return (await change(request, user.id, id.data)) ?? NextResponse.json({ ok: true });
  };

/** A change that saves the request's checked JSON body for the id. */
export const writeBody =
  <T>(schema: z.ZodType<T>, write: (userId: string, id: string, body: T) => Promise<void>) =>
  async (request: Request, userId: string, id: string) => {
    const body = await parseBody(request, schema);
    if (!body.ok) return body.response;
    await write(userId, id, body.data);
    return null;
  };

/** A change that deletes the user's row for the id. */
export const deleteRow =
  (remove: (userId: string, id: string) => Promise<void>) =>
  async (_request: Request, userId: string, id: string) => {
    await remove(userId, id);
    return null;
  };

/** A change's outcome as a route answers it: nothing on success, else 404 for not-found and 409 for a conflict. */
export const answer = (result: { ok: true } | { ok: false; error: string }) =>
  result.ok
    ? null
    : NextResponse.json(
        { error: result.error },
        { status: result.error === "not-found" ? 404 : 409 },
      );

/** A change that applies the request's checked JSON body to the id, answering its outcome. */
export const changeBody =
  <T>(
    schema: z.ZodType<T>,
    change: (
      userId: string,
      id: string,
      body: T,
    ) => Promise<{ ok: true } | { ok: false; error: string }>,
  ) =>
  async (request: Request, userId: string, id: string) => {
    const body = await parseBody(request, schema);
    if (!body.ok) return body.response;
    return answer(await change(userId, id, body.data));
  };
