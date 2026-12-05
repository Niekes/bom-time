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
