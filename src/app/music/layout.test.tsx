// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { metadata as dashboardMetadata } from "@/app/dashboard/layout";
import { IntlWrapper } from "@/features/music/utils/test-intl";

vi.mock("next/navigation", () => ({ usePathname: () => "/music/watch-later" }));
vi.mock("@/features/music/components/search-box", () => ({
  SearchBox: () => <search data-testid="search" />,
}));

const { default: MusicLayout, metadata } = await import("@/app/music/layout");

describe("MusicLayout", () => {
  it("puts a search box and the Music tabs above every Music page, in the signed-in shell", () => {
    render(<MusicLayout>page</MusicLayout>, { wrapper: IntlWrapper });

    const tabs = within(screen.getByRole("navigation", { name: "Musik-Bereiche" }));
    expect(tabs.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/music",
      "/music/subscriptions",
      "/music/playlists",
      "/music/watch-later",
      "/music/history",
    ]);
    // The Feed is /music itself, so it is current only there
    expect(tabs.getByRole("link", { name: "Feed" }).getAttribute("aria-current")).toBeNull();
    expect(tabs.getByRole("link", { name: "Später ansehen" }).getAttribute("aria-current")).toBe(
      "page",
    );
    expect(screen.getByTestId("search")).toBeTruthy();
    expect(screen.getByText("page")).toBeTruthy();
    expect(metadata).toBe(dashboardMetadata);
  });
});
