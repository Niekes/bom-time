// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/features/music/utils/test-intl";
import { germanTranslations } from "@/lib/i18n/test-translations";

vi.mock("next-intl/server", () => ({ getTranslations: germanTranslations }));
vi.mock("@/features/music/components/saved-videos-panel", () => ({
  SavedVideosPanel: () => <div data-testid="saved-videos" />,
}));

const { default: SavedVideosPage } = await import("@/app/(shell)/music/library/songs/page");

describe("SavedVideosPage", () => {
  it("frames the user's Saved Videos under its title", async () => {
    render(await SavedVideosPage(), { wrapper: IntlWrapper });

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Gespeicherte Songs");
    expect(screen.getByTestId("saved-videos")).toBeTruthy();
  });
});
