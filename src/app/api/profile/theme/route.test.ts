import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetUser, mockSetUserTheme } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(),
  mockSetUserTheme: vi.fn<(userId: string, theme: string) => Promise<void>>(),
}));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("@/features/profile/server/theme", () => ({ setUserTheme: mockSetUserTheme }));

const { PUT } = await import("@/app/api/profile/theme/route");

const put = (body: unknown) =>
  new Request("http://localhost/api/profile/theme", { method: "PUT", body: JSON.stringify(body) });

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser.mockResolvedValue({ id: "u1" });
});

describe("PUT /api/profile/theme", () => {
  it("rejects a visitor", async () => {
    mockGetUser.mockResolvedValue(null);

    expect((await PUT(put({ theme: "dark" }), {})).status).toBe(401);
    expect(mockSetUserTheme).not.toHaveBeenCalled();
  });

  it("rejects an unknown theme", async () => {
    expect((await PUT(put({ theme: "sepia" }), {})).status).toBe(400);
    expect(mockSetUserTheme).not.toHaveBeenCalled();
  });

  it("stores the theme and mirrors it into the cookie", async () => {
    const res = await PUT(put({ theme: "dark" }), {});

    expect(await res.json()).toEqual({ theme: "dark" });
    expect(mockSetUserTheme).toHaveBeenCalledWith("u1", "dark");
    expect(res.cookies.get("theme")).toMatchObject({ value: "dark", httpOnly: true, path: "/" });
  });
});
