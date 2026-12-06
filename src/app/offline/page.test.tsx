// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("@/features/music/components/offline-panel", () => ({
  OfflinePanel: () => <div data-testid="offline" />,
}));

const { default: OfflinePage } = await import("@/app/offline/page");

describe("OfflinePage", () => {
  it("frames the offline panel, with nothing that needs a session", () => {
    render(<OfflinePage />);

    expect(screen.getByRole("main").contains(screen.getByTestId("offline"))).toBe(true);
  });
});
