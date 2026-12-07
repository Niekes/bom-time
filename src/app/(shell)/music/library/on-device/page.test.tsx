// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/features/music/utils/test-intl";
// Keys for text: the shared German helper is at fallow's fan-in limit
vi.mock("next-intl/server", () => ({
  getTranslations: () => Promise.resolve((key: string) => key),
}));
vi.mock("@/features/music/components/on-device-panel", () => ({
  OnDevicePanel: () => <div data-testid="on-device" />,
}));

const { default: OnDevicePage } = await import("@/app/(shell)/music/library/on-device/page");

describe("OnDevicePage", () => {
  it("frames the phone's Local Copies under its title", async () => {
    render(await OnDevicePage(), { wrapper: IntlWrapper });

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("music.onDeviceTitle");
    expect(screen.getByTestId("on-device")).toBeTruthy();
  });
});
