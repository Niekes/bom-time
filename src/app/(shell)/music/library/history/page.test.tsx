// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/features/music/utils/test-intl";
import { germanTranslations } from "@/lib/i18n/test-translations";

vi.mock("next-intl/server", () => ({ getTranslations: germanTranslations }));
vi.mock("@/features/music/components/history-panel", () => ({
  HistoryPanel: () => <div data-testid="history" />,
}));

const { default: HistoryPage } = await import("@/app/(shell)/music/library/history/page");

describe("HistoryPage", () => {
  it("frames the user's history under its title", async () => {
    render(await HistoryPage(), { wrapper: IntlWrapper });

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Verlauf");
    expect(screen.getByTestId("history")).toBeTruthy();
  });
});
