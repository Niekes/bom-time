// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/lib/i18n/test-intl";

vi.mock("@/app/dashboard/sign-out-button", () => ({
  SignOutButton: () => <button type="button" aria-label="sign-out" />,
}));

const { default: DashboardLayout, metadata } = await import("@/app/dashboard/layout");

const href = (name: string) => screen.getByRole("link", { name }).getAttribute("href");

describe("DashboardLayout", () => {
  it("renders the page under a header with home, profile and sign-out, hidden from search engines", () => {
    render(<DashboardLayout>page</DashboardLayout>, { wrapper: IntlWrapper });

    expect(href("Start")).toBe("/dashboard");
    expect(href("Profil")).toBe("/dashboard/profile");
    expect(screen.getByRole("button", { name: "sign-out" })).toBeTruthy();
    expect(screen.getByText("page")).toBeTruthy();
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});
