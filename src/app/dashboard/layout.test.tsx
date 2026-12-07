// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/lib/i18n/test-intl";

const { pathname } = vi.hoisted(() => ({ pathname: { current: "/music" } }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }));

const { default: DashboardLayout, metadata } = await import("@/app/dashboard/layout");

describe("DashboardLayout", () => {
  it("renders the page with a tab bar to Feed, Search, Library and Profile, hidden from search engines", () => {
    render(<DashboardLayout>page</DashboardLayout>, { wrapper: IntlWrapper });

    const tabs = screen.getAllByRole("link");
    expect(tabs.map((link) => link.getAttribute("href"))).toEqual([
      "/music",
      "/music/search",
      "/music/library",
      "/dashboard/profile",
    ]);
    expect(tabs.map((link) => link.textContent)).toEqual([
      "Feed",
      "Suchen",
      "Bibliothek",
      "Profil",
    ]);
    expect(screen.getByRole("main").textContent).toBe("page");
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it("marks the tab the user is in: the Library for its sections, the Feed only on itself", () => {
    pathname.current = "/music/library/history";
    render(<DashboardLayout>page</DashboardLayout>, { wrapper: IntlWrapper });

    expect(screen.getByRole("link", { current: "page" }).textContent).toBe("Bibliothek");
  });
});
