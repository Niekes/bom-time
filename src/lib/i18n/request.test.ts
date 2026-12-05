import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { cookie, acceptLanguage } = vi.hoisted(() => ({
  cookie: { value: undefined as string | undefined },
  acceptLanguage: { value: null as string | null },
}));
vi.mock("next/headers", () => ({
  cookies: () =>
    Promise.resolve({ get: () => (cookie.value ? { value: cookie.value } : undefined) }),
  headers: () =>
    Promise.resolve(
      new Headers(acceptLanguage.value ? { "accept-language": acceptLanguage.value } : {}),
    ),
}));
// The real getRequestConfig only runs inside React Server Components; it returns its argument
vi.mock("next-intl/server", () => ({ getRequestConfig: <T>(config: T) => config }));

const { default: requestConfig } = await import("./request");
const { de } = await import("./messages/de");
const { pt } = await import("./messages/pt");

// The config reads no params, so it is called without the deprecated requestLocale
const resolve = requestConfig as () => ReturnType<typeof requestConfig>;

beforeEach(() => {
  cookie.value = undefined;
  acceptLanguage.value = null;
});

describe("request config", () => {
  it("uses the locale cookie of a signed-in user", async () => {
    cookie.value = "pt-PT";
    acceptLanguage.value = "de";

    expect(await resolve()).toEqual({ locale: "pt-PT", messages: pt });
  });

  it("falls back to the browser language when the cookie is missing or unknown", async () => {
    cookie.value = "fr";
    acceptLanguage.value = "pt-BR";

    expect(await resolve()).toEqual({ locale: "pt-PT", messages: pt });
  });

  it("defaults to German", async () => {
    expect(await resolve()).toEqual({ locale: "de", messages: de });
  });
});
