// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/lib/i18n/test-intl";
import { germanTranslations } from "@/lib/i18n/test-translations";

vi.mock("next-intl/server", () => ({ getTranslations: germanTranslations }));
const { mockGetUser, mockWeatherConfigured } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => Promise<unknown>>(),
  mockWeatherConfigured: vi.fn<() => boolean>(),
}));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("@/features/profile/components/skip-categories-list", () => ({
  SkipCategoriesList: ({ initial }: { initial: string[] }) => (
    <div data-testid="skip">{initial.join(",")}</div>
  ),
}));

vi.mock("@/features/profile/components/profile-panel", () => ({
  ProfilePanel: ({ theme }: { theme: string }) => <fieldset data-testid="theme">{theme}</fieldset>,
}));

vi.mock("@/features/weather/server/weather", () => ({ weatherConfigured: mockWeatherConfigured }));
vi.mock("@/features/weather/components/weather-section", () => ({
  WeatherSection: () => <p data-testid="weather" />,
}));

vi.mock("@/features/profile/components/passkey-list", () => ({
  PasskeyList: () => <section aria-label="passkeys" />,
}));

vi.mock("@/app/(shell)/dashboard/sign-out-button", () => ({
  SignOutButton: () => <button type="button" aria-label="sign-out" />,
}));

vi.mock("@/features/profile/components/build-info", () => ({
  BuildInfo: ({ page }: { page?: string }) => <p data-testid="build">{page}</p>,
}));

const { default: ProfilePage } = await import("@/app/(shell)/dashboard/profile/page");

beforeEach(() => {
  mockWeatherConfigured.mockReturnValue(true);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("ProfilePage", () => {
  it("frames the profile panel, the user's Theme and Skip Segment kinds, the passkeys and sign-out", async () => {
    mockGetUser.mockResolvedValue({ id: "u1", theme: "dark", skipCategories: ["intro"] });
    render(await ProfilePage(), { wrapper: IntlWrapper });

    expect(screen.getByRole("heading").textContent).toBe("Profil");
    expect(screen.getByRole("group").textContent).toBe("dark");
    expect(screen.getByRole("region", { name: "passkeys" })).toBeTruthy();
    expect(screen.getByTestId("theme").textContent).toBe("dark");
    expect(screen.getByTestId("skip").textContent).toBe("intro");
    expect(screen.getByTestId("weather")).toBeTruthy();
    expect(screen.getByRole("button", { name: "sign-out" })).toBeTruthy();
  });

  it("shows the Build this page was rendered with", async () => {
    vi.stubEnv("NEXT_DEPLOYMENT_ID", "abc1234-1765000000");
    mockGetUser.mockResolvedValue(null);
    render(await ProfilePage(), { wrapper: IntlWrapper });

    expect(screen.getByTestId("build").textContent).toBe("abc1234-1765000000");
  });

  it("shows System and no kinds without a session (the proxy sends visitors away first)", async () => {
    mockGetUser.mockResolvedValue(null);
    render(await ProfilePage(), { wrapper: IntlWrapper });

    expect(screen.getByTestId("theme").textContent).toBe("system");
    expect(screen.getByTestId("skip").textContent).toBe("");
  });

  it("has no Weather section while the server has no Weather key", async () => {
    mockGetUser.mockResolvedValue({ id: "u1" });
    mockWeatherConfigured.mockReturnValue(false);
    render(await ProfilePage(), { wrapper: IntlWrapper });

    expect(screen.queryByTestId("weather")).toBeNull();
  });
});
