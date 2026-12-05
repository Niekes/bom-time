// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/lib/i18n/test-intl";

vi.mock("@/features/profile/components/profile-panel", () => ({
  ProfilePanel: () => <fieldset />,
}));

vi.mock("@/features/profile/components/passkey-list", () => ({
  PasskeyList: () => <section aria-label="passkeys" />,
}));

const { default: ProfilePage } = await import("@/app/dashboard/profile/page");

describe("ProfilePage", () => {
  it("frames the profile panel and the passkeys under its title", () => {
    render(<ProfilePage />, { wrapper: IntlWrapper });

    expect(screen.getByRole("heading").textContent).toBe("Profil");
    expect(screen.getByRole("group")).toBeTruthy();
    expect(screen.getByRole("region", { name: "passkeys" })).toBeTruthy();
  });
});
