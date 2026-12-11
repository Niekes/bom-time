// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/lib/i18n/test-intl";

const { pathname } = vi.hoisted(() => ({ pathname: { current: "/music" } }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }));
// Tested on its own: it needs the Library, the Recipes and Playing
vi.mock("@/app/(shell)/voice-command", () => ({
  VoiceCommand: () => <button>Sprachbefehl</button>,
}));

const { default: ShellLayout, metadata } = await import("@/app/(shell)/layout");

describe("ShellLayout", () => {
  it("renders the page with a tab bar to Start, Library, Recipes and Profile and the Voice Command, hidden from search engines", () => {
    render(<ShellLayout>page</ShellLayout>, { wrapper: IntlWrapper });

    expect(screen.getByRole("button", { name: "Sprachbefehl" })).toBeDefined();
    const tabs = screen.getAllByRole("link");
    expect(tabs.map((link) => link.getAttribute("href"))).toEqual([
      "/music",
      "/music/library",
      "/dashboard/recipes",
      "/dashboard/profile",
    ]);
    expect(tabs.map((link) => link.textContent)).toEqual(["Start", "Musik", "Rezepte", "Profil"]);
    expect(screen.getByRole("main").textContent).toBe("page");
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it("marks the tab the user is in: the Library for its sections, Start only on itself", () => {
    pathname.current = "/music/library/history";
    render(<ShellLayout>page</ShellLayout>, { wrapper: IntlWrapper });

    expect(screen.getByRole("link", { current: "page" }).textContent).toBe("Musik");
  });
});
