import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const env = vi.hoisted(() => ({ SIGNUP_ENABLED: true }));
vi.mock("@/lib/env", () => ({ env }));

const { signUpRegistration } = await import("./sign-up");

// Google Password Manager's authenticator id
const GOOGLE = "ea9b8d66-4d01-1d21-3ce4-b6b48cb575d4";
const ANNA = JSON.stringify({ name: " Anna ", email: "Anna@Niekes.com" });

type Found = { id: string } | null;
const fakeCtx = ({
  users = 0,
  taken = false,
  cookie = null as string | null,
  headers = new Headers({ "accept-language": "pt-BR,pt;q=0.9" }),
} = {}) => ({
  headers,
  getCookie: () => cookie,
  context: {
    adapter: { count: vi.fn<() => Promise<number>>(() => Promise.resolve(users)) },
    internalAdapter: {
      findUserByEmail: vi.fn<() => Promise<{ user: Found } | null>>(() =>
        Promise.resolve(taken ? { user: { id: "u0" } } : null),
      ),
      findUserById: vi.fn<() => Promise<Found>>(() => Promise.resolve(null)),
      createUser: vi.fn<(...args: unknown[]) => Promise<Found>>(() =>
        Promise.resolve({ id: "u1" }),
      ),
    },
  },
});

// The plugin's GenericEndpointContext is large; the hooks use only what fakeCtx has
type Ctx = Parameters<NonNullable<typeof signUpRegistration.resolveUser>>[0]["ctx"];
type Verified = Parameters<NonNullable<typeof signUpRegistration.afterVerification>>[0];
const verify = (
  ctx: ReturnType<typeof fakeCtx>,
  context: string | null = ANNA,
  aaguid: string = GOOGLE,
) =>
  signUpRegistration.afterVerification({
    ctx: ctx as unknown as Ctx,
    context,
    user: { id: "handle", name: "anna@niekes.com" },
    verification: { registrationInfo: { aaguid } },
  } as Verified);
const resolve = (ctx: ReturnType<typeof fakeCtx>, context: string | null = ANNA) =>
  signUpRegistration.resolveUser({ ctx: ctx as unknown as Ctx, context });

beforeEach(() => {
  env.SIGNUP_ENABLED = true;
});

describe("starting a sign-up", () => {
  it("is refused while sign-up is closed", async () => {
    env.SIGNUP_ENABLED = false;

    await expect(resolve(fakeCtx())).rejects.toMatchObject({ statusCode: 403 });
  });

  it.each([
    null,
    "not json",
    JSON.stringify({ name: "", email: "a@niekes.com" }),
    JSON.stringify({ name: "Anna", email: "anna@example.com" }),
  ])(
    "is refused without a name and a valid email on the household's domain (%j)",
    async (context) => {
      await expect(resolve(fakeCtx(), context)).rejects.toMatchObject({ statusCode: 400 });
    },
  );

  it("is refused for an email another user has", async () => {
    await expect(resolve(fakeCtx({ taken: true }))).rejects.toMatchObject({ statusCode: 400 });
  });

  it("names the passkey after the email, for the password manager", async () => {
    const user = await resolve(fakeCtx());

    expect(user).toMatchObject({ name: "anna@niekes.com", displayName: "Anna" });
    expect(user.id).toHaveLength(36);
  });
});

describe("finishing a sign-up once the passkey is verified", () => {
  it("makes the first user admin, in the language the sign-up page was shown in", async () => {
    const ctx = fakeCtx();

    expect(await verify(ctx)).toEqual({ userId: "u1", name: "Google Password Manager" });
    expect(ctx.context.internalAdapter.createUser).toHaveBeenCalledWith(
      {
        name: "Anna",
        email: "anna@niekes.com",
        emailVerified: false,
        role: "admin",
        locale: "pt-BR",
      },
      { method: "passkey" },
    );
  });

  it("keeps the language a visitor already picked, kept in the locale cookie", async () => {
    const ctx = fakeCtx({ cookie: "de", headers: undefined });

    await verify(ctx);

    expect(ctx.context.internalAdapter.createUser).toHaveBeenCalledWith(
      expect.objectContaining({ locale: "de" }),
      { method: "passkey" },
    );
  });

  it("makes every later user a member", async () => {
    const ctx = fakeCtx({ users: 1 });

    await verify(ctx);

    expect(ctx.context.internalAdapter.createUser).toHaveBeenCalledWith(
      expect.objectContaining({ role: "member" }),
      { method: "passkey" },
    );
  });
});

describe("a verified passkey registration", () => {
  it("creates nobody when sign-up closed during the ceremony", async () => {
    const ctx = fakeCtx();
    env.SIGNUP_ENABLED = false;

    await expect(verify(ctx)).rejects.toMatchObject({ statusCode: 403 });
    expect(ctx.context.internalAdapter.createUser).not.toHaveBeenCalled();
  });

  it("leaves a signed-in user's new passkey on that user", async () => {
    const ctx = fakeCtx();
    ctx.context.internalAdapter.findUserById.mockResolvedValue({ id: "handle" });

    expect(await verify(ctx, null)).toEqual({ name: "Google Password Manager" });
    expect(ctx.context.internalAdapter.createUser).not.toHaveBeenCalled();
  });

  it("leaves a passkey from an unknown authenticator unnamed, so the list shows Passkey", async () => {
    const ctx = fakeCtx();
    ctx.context.internalAdapter.findUserById.mockResolvedValue({ id: "handle" });

    // Apple reports an all-zero authenticator id
    expect(await verify(ctx, null, "00000000-0000-0000-0000-000000000000")).toEqual({ name: "" });
  });
});
