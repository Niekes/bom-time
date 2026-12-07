// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/features/music/utils/test-intl";
import { germanTranslations } from "@/lib/i18n/test-translations";

vi.mock("next-intl/server", () => ({ getTranslations: germanTranslations }));
vi.mock("@/features/music/components/watch-later-panel", () => ({
  WatchLaterPanel: () => <div data-testid="watch-later" />,
}));

const { default: WatchLaterPage } = await import("@/app/(shell)/music/library/watch-later/page");

describe("WatchLaterPage", () => {
  it("frames the user's Watch Later under its title", async () => {
    render(await WatchLaterPage(), { wrapper: IntlWrapper });

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Später ansehen");
    expect(screen.getByTestId("watch-later")).toBeTruthy();
  });
});
