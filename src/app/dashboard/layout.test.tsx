// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/lib/i18n/test-intl";

const { pathname } = vi.hoisted(() => ({ pathname: { current: "/dashboard" } }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }));

const { default: DashboardLayout, metadata } = await import("@/app/dashboard/layout");

describe("DashboardLayout", () => {
  it("renders the page with a navigation to Start, Music and Profile, hidden from search engines", () => {
    render(<DashboardLayout>page</DashboardLayout>, { wrapper: IntlWrapper });

    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/dashboard",
      "/music",
      "/dashboard/profile",
    ]);
    expect(screen.getByRole("main").textContent).toBe("page");
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it("marks the destination the user is in, Music for all its pages", () => {
    pathname.current = "/music/history";
    render(<DashboardLayout>page</DashboardLayout>, { wrapper: IntlWrapper });

    expect(screen.getByRole("link", { name: "Musik" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Start" }).getAttribute("aria-current")).toBeNull();
  });
});
