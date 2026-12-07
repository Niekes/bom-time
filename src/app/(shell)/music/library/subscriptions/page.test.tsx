// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/features/music/utils/test-intl";
import { germanTranslations } from "@/lib/i18n/test-translations";

vi.mock("next-intl/server", () => ({ getTranslations: germanTranslations }));
vi.mock("@/features/music/components/subscriptions-panel", () => ({
  SubscriptionsPanel: () => <div data-testid="subscriptions" />,
}));

const { default: SubscriptionsPage } =
  await import("@/app/(shell)/music/library/subscriptions/page");

describe("SubscriptionsPage", () => {
  it("frames the user's Subscriptions under its title", async () => {
    render(await SubscriptionsPage(), { wrapper: IntlWrapper });

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Abonnements");
    expect(screen.getByTestId("subscriptions")).toBeTruthy();
  });
});
