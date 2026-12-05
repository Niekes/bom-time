// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { metadata as dashboardMetadata } from "@/app/dashboard/layout";
import { IntlWrapper } from "@/features/music/utils/test-intl";

vi.mock("@/app/dashboard/sign-out-button", () => ({ SignOutButton: () => null }));
vi.mock("@/features/music/components/search-box", () => ({
  SearchBox: () => <search data-testid="search" />,
}));

const { default: MusicLayout, metadata } = await import("@/app/music/layout");

describe("MusicLayout", () => {
  it("puts a search box above every Music page, in the signed-in shell", () => {
    render(<MusicLayout>page</MusicLayout>, { wrapper: IntlWrapper });

    expect(screen.getByRole("link", { name: "Musik" })).toBeTruthy();
    expect(screen.getByTestId("search")).toBeTruthy();
    expect(screen.getByText("page")).toBeTruthy();
    expect(metadata).toBe(dashboardMetadata);
  });
});
