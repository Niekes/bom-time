// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/features/music/utils/test-intl";
import { germanTranslations } from "@/lib/i18n/test-translations";

vi.mock("next-intl/server", () => ({ getTranslations: germanTranslations }));
vi.mock("@/features/music/components/playlists-panel", () => ({
  PlaylistsPanel: () => <div data-testid="playlists" />,
}));

const { default: PlaylistsPage } = await import("@/app/(shell)/music/library/playlists/page");

describe("PlaylistsPage", () => {
  it("frames the user's Saved Playlists under their title", async () => {
    render(await PlaylistsPage(), { wrapper: IntlWrapper });

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Playlists");
    expect(screen.getByTestId("playlists")).toBeTruthy();
  });
});
