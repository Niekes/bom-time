// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/features/music/utils/test-intl";

vi.mock("next/navigation", () => ({ usePathname: () => "/music/library" }));

const { default: LibraryLayout } = await import("@/app/music/library/layout");

describe("LibraryLayout", () => {
  it("puts a chip per Library section above it, the Saved Playlists first and current", () => {
    render(<LibraryLayout>page</LibraryLayout>, { wrapper: IntlWrapper });

    const chips = within(screen.getByRole("navigation", { name: "Bibliothek-Bereiche" }));
    expect(chips.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/music/library",
      "/music/library/watch-later",
      "/music/library/subscriptions",
      "/music/library/history",
      "/music/library/on-device",
    ]);
    // Exact: the Playlists chip is not current on the other sections below it
    expect(chips.getByRole("link", { current: "page" }).textContent).toBe("Playlists");
    expect(screen.getByText("page")).toBeTruthy();
  });
});
