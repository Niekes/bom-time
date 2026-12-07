// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/features/music/utils/test-intl";

vi.mock("@/features/music/components/recently-played", () => ({
  RecentlyPlayed: () => <div data-testid="recent" />,
}));
vi.mock("@/features/music/components/saved-videos-panel", () => ({
  SavedVideosPanel: () => <div data-testid="favourites" />,
}));

const { default: MusicPage } = await import("@/app/(shell)/music/page");

describe("MusicPage", () => {
  it("shows what the user played last, then the Favourites, under the Start title", () => {
    render(<MusicPage />, { wrapper: IntlWrapper });

    expect(screen.getAllByRole("heading").map((h) => h.textContent)).toEqual([
      "Start",
      "Favoriten",
    ]);
    expect(screen.getByTestId("recent")).toBeTruthy();
    expect(screen.getByTestId("favourites")).toBeTruthy();
  });
});
