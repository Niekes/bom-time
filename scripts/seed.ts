// Creates the app's two accounts (sign-up is disabled): `pnpm db:seed` after `pnpm db:migrate`.
// Names, emails and initial passwords come from SEED_* in .env, so nothing personal is in the repo.
import "dotenv/config";

import { fileURLToPath } from "node:url";

import { eq } from "drizzle-orm";
import { z } from "zod";

import { auth } from "../src/lib/auth";
import { db } from "../src/lib/db/drizzle";
import { users } from "../src/lib/db/schema";

const accountSchema = z.object({
  name: z.string().trim().min(1),
  email: z.email().transform((email) => email.toLowerCase()),
  // Better Auth's minimum
  password: z.string().min(8),
});

const account = (vars: Record<string, string | undefined>, prefix: "ADMIN" | "MEMBER") => {
  const parsed = accountSchema.safeParse({
    name: vars[`SEED_${prefix}_NAME`],
    email: vars[`SEED_${prefix}_EMAIL`],
    password: vars[`SEED_${prefix}_PASSWORD`],
  });
  if (parsed.success) return parsed.data;
  throw new Error(
    `Set SEED_${prefix}_NAME, SEED_${prefix}_EMAIL and SEED_${prefix}_PASSWORD (8+ characters) in .env:\n${z.prettifyError(parsed.error)}`,
  );
};

/** The owner (admin) and the second user (member, the default role), read from the environment. */
export const seedAccounts = (vars: Record<string, string | undefined>) => ({
  admin: account(vars, "ADMIN"),
  member: account(vars, "MEMBER"),
});

/** Creates each missing account; an existing one (same email) is left alone, password included. */
export const seed = async (accounts: ReturnType<typeof seedAccounts>) => {
  for (const [role, body] of Object.entries(accounts)) {
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, body.email));
    if (existing) {
      console.log(`The ${role} account exists, left unchanged.`);
      continue;
    }
    await auth.api.createUser({ body: role === "admin" ? { ...body, role } : body });
    console.log(`Created the ${role} account.`);
  }
};

const run = async () => {
  await seed(seedAccounts(process.env));
  await db.$client.end();
};

// "".concat: vite-plus passes a non-string import.meta.url at runtime
if (process.argv[1] === fileURLToPath("".concat(import.meta.url))) void run();
