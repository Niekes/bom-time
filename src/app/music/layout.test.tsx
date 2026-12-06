// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { metadata as dashboardMetadata } from "@/app/dashboard/layout";
import { IntlWrapper } from "@/features/music/utils/test-intl";

vi.mock("next/navigation", () => ({ usePathname: () => "/music/library/watch-later" }));

const { default: MusicLayout, metadata } = await import("@/app/music/layout");

describe("MusicLayout", () => {
  it("puts Feed, Search and Library above every Music page, in the signed-in shell", () => {
    render(<MusicLayout>page</MusicLayout>, { wrapper: IntlWrapper });

    const tabs = within(screen.getByRole("navigation", { name: "Musik-Bereiche" }));
    expect(tabs.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/music",
      "/music/search",
      "/music/library",
    ]);
    // The Feed is /music itself, so it is current only there; the Library covers its sections
    expect(tabs.getByRole("link", { name: "Feed" }).getAttribute("aria-current")).toBeNull();
    expect(tabs.getByRole("link", { name: "Bibliothek" }).getAttribute("aria-current")).toBe(
      "page",
    );
    expect(screen.getByRole("main").textContent).toMatch(/page$/);
    expect(metadata).toBe(dashboardMetadata);
  });
});
