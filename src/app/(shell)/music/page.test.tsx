// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/features/music/utils/test-intl";

vi.mock("@/features/music/components/folder-links", () => ({
  FolderLinks: () => <div data-testid="folders" />,
}));
vi.mock("@/features/music/components/new-folder-form", () => ({
  NewFolderForm: () => <div data-testid="new-folder" />,
}));
vi.mock("@/features/music/components/recently-played", () => ({
  RecentlyPlayed: () => <div data-testid="recent" />,
}));
vi.mock("@/features/music/components/feed-panel", () => ({
  FeedPanel: () => <div data-testid="feed" />,
}));

const { default: MusicPage } = await import("@/app/(shell)/music/page");

describe("MusicPage", () => {
  it("shows what the user played last, then the Feed, under the Music title", () => {
    render(<MusicPage />, { wrapper: IntlWrapper });

    expect(screen.getByRole("heading").textContent).toBe("Musik");
    expect(screen.getByTestId("recent")).toBeTruthy();
    expect(screen.getByTestId("folders")).toBeTruthy();
    expect(screen.getByTestId("feed")).toBeTruthy();
  });
});
