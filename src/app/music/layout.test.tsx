// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { metadata as dashboardMetadata } from "@/app/dashboard/layout";
import { IntlWrapper } from "@/features/music/utils/test-intl";

vi.mock("next/navigation", () => ({ usePathname: () => "/music" }));

const { default: MusicLayout, metadata } = await import("@/app/music/layout");

describe("MusicLayout", () => {
  it("puts every Music page in the signed-in shell, with no menu above it", () => {
    render(<MusicLayout>page</MusicLayout>, { wrapper: IntlWrapper });

    expect(screen.getAllByRole("navigation")).toHaveLength(1);
    expect(screen.getByRole("main").textContent).toMatch(/page$/);
    expect(metadata).toBe(dashboardMetadata);
  });
});
