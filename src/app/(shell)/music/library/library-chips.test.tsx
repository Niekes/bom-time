// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/features/music/utils/test-intl";

vi.mock("next/navigation", () => ({ usePathname: () => "/music/library" }));

const { LibraryChips } = await import("@/app/(shell)/music/library/library-chips");

describe("LibraryChips", () => {
  it("offers a chip per Library section, the Saved Playlists first and current", () => {
    render(<LibraryChips />, { wrapper: IntlWrapper });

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
  });
});
