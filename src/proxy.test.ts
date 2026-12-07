import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vite-plus/test";

const { mockGetSession } = vi.hoisted(() => ({ mockGetSession: vi.fn<() => Promise<unknown>>() }));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession: mockGetSession } } }));

const { config, proxy } = await import("@/proxy");

const request = (path: string, cookie?: string) =>
  new NextRequest(`http://localhost:3000${path}`, cookie ? { headers: { cookie } } : {});

describe("proxy", () => {
  it("guards only the dashboard and Music", () => {
    expect(config.matcher).toEqual(["/dashboard/:path*", "/music/:path*"]);
  });

  it("lets a signed-in user through", async () => {
    mockGetSession.mockResolvedValue({ user: { id: "u1", locale: "de", theme: "system" } });

    const res = await proxy(request("/dashboard", "NEXT_LOCALE=de; theme=system"));

    expect(res.headers.get("x-middleware-next")).toBe("1");
    expect(res.cookies.getAll()).toEqual([]);
  });

  it("mirrors the user's stored locale into the cookie for this render and the browser", async () => {
    mockGetSession.mockResolvedValue({ user: { id: "u1", locale: "pt-BR", theme: "system" } });

    const res = await proxy(request("/dashboard", "NEXT_LOCALE=de; theme=system"));

    expect(res.headers.get("x-middleware-next")).toBe("1");
    expect(res.cookies.get("NEXT_LOCALE")?.value).toBe("pt-BR");
    expect(res.headers.get("x-middleware-request-cookie")).toContain("NEXT_LOCALE=pt-BR");
  });

  it("mirrors the user's stored theme into the cookie, as after sign-in on a new device", async () => {
    mockGetSession.mockResolvedValue({ user: { id: "u1", locale: "de", theme: "dark" } });

    const res = await proxy(request("/dashboard", "NEXT_LOCALE=de"));

    expect(res.cookies.get("theme")?.value).toBe("dark");
    expect(res.cookies.get("NEXT_LOCALE")).toBeUndefined();
    expect(res.headers.get("x-middleware-request-cookie")).toContain("theme=dark");
  });

  it("sends a visitor to sign-in and remembers where they were going", async () => {
    mockGetSession.mockResolvedValue(null);

    const res = await proxy(request("/dashboard/profile?x=1"));
    const location = new URL(res.headers.get("location") ?? "");

    expect(location.pathname).toBe("/sign-in");
    expect(location.searchParams.get("next")).toBe("/dashboard/profile?x=1");
  });
});
