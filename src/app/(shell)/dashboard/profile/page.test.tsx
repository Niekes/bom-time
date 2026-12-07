// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/lib/i18n/test-intl";
import { germanTranslations } from "@/lib/i18n/test-translations";

vi.mock("next-intl/server", () => ({ getTranslations: germanTranslations }));
const { mockGetUser } = vi.hoisted(() => ({ mockGetUser: vi.fn<() => Promise<unknown>>() }));
vi.mock("@/lib/db/queries", () => ({ getUser: mockGetUser }));
vi.mock("@/features/profile/components/skip-categories-list", () => ({
  SkipCategoriesList: ({ initial }: { initial: string[] }) => (
    <div data-testid="skip">{initial.join(",")}</div>
  ),
}));

vi.mock("@/features/profile/components/profile-panel", () => ({
  ProfilePanel: () => <fieldset />,
}));

vi.mock("@/features/profile/components/passkey-list", () => ({
  PasskeyList: () => <section aria-label="passkeys" />,
}));

vi.mock("@/app/(shell)/dashboard/sign-out-button", () => ({
  SignOutButton: () => <button type="button" aria-label="sign-out" />,
}));

const { default: ProfilePage } = await import("@/app/(shell)/dashboard/profile/page");

describe("ProfilePage", () => {
  it("frames the profile panel, the user's Skip Segment kinds, the passkeys and sign-out", async () => {
    mockGetUser.mockResolvedValue({ id: "u1", skipCategories: ["intro"] });
    render(await ProfilePage(), { wrapper: IntlWrapper });

    expect(screen.getByRole("heading").textContent).toBe("Profil");
    expect(screen.getByRole("group")).toBeTruthy();
    expect(screen.getByRole("region", { name: "passkeys" })).toBeTruthy();
    expect(screen.getByTestId("skip").textContent).toBe("intro");
    expect(screen.getByRole("button", { name: "sign-out" })).toBeTruthy();
  });

  it("shows no kinds without a session (the proxy sends visitors away first)", async () => {
    mockGetUser.mockResolvedValue(null);
    render(await ProfilePage(), { wrapper: IntlWrapper });

    expect(screen.getByTestId("skip").textContent).toBe("");
  });
});
