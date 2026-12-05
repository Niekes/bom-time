import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { mockGetUser, mockSetUserLocale } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(),
  mockSetUserLocale: vi.fn<(userId: string, locale: string) => Promise<void>>(),
}));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("@/features/profile/server/locale", () => ({ setUserLocale: mockSetUserLocale }));

const { PUT } = await import("@/app/api/profile/locale/route");

const put = (body: unknown) =>
  new Request("http://localhost/api/profile/locale", { method: "PUT", body: JSON.stringify(body) });

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser.mockResolvedValue({ id: "u1" });
});

describe("PUT /api/profile/locale", () => {
  it("rejects a visitor", async () => {
    mockGetUser.mockResolvedValue(null);

    expect((await PUT(put({ locale: "de" }), {})).status).toBe(401);
    expect(mockSetUserLocale).not.toHaveBeenCalled();
  });

  it("rejects an unsupported locale", async () => {
    expect((await PUT(put({ locale: "pt-PT" }), {})).status).toBe(400);
    expect(mockSetUserLocale).not.toHaveBeenCalled();
  });

  it("stores the locale and mirrors it into the cookie", async () => {
    const res = await PUT(put({ locale: "pt-BR" }), {});

    expect(await res.json()).toEqual({ locale: "pt-BR" });
    expect(mockSetUserLocale).toHaveBeenCalledWith("u1", "pt-BR");
    expect(res.cookies.get("NEXT_LOCALE")).toMatchObject({
      value: "pt-BR",
      httpOnly: true,
      path: "/",
    });
  });
});
