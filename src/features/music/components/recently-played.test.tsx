// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { RecentlyPlayed } from "@/features/music/components/recently-played";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);

const entry = (n: number) => ({
  videoId: `video${String(n).padStart(6, "0")}`,
  title: `Song ${String(n)}`,
  author: "Rick Astley",
  authorId: "UCuAXFkgsw1L7xaCfnd5JJOw",
  position: 53,
  duration: 212,
  watchedAt: new Date().toISOString(),
});
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <IntlWrapper>{children}</IntlWrapper>
  </QueryClientProvider>
);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("RecentlyPlayed", () => {
  it("shows the ten newest videos the user played", async () => {
    fetchMock.mockResolvedValueOnce(Response.json(Array.from({ length: 12 }, (_, n) => entry(n))));
    render(<RecentlyPlayed />, { wrapper });

    expect(await screen.findByRole("heading", { name: "Zuletzt gehört" })).toBeTruthy();
    expect(screen.getAllByRole("link")).toHaveLength(10);
    expect(screen.getByText("Song 0")).toBeTruthy();
  });

  it("shows nothing before the user played anything", async () => {
    fetchMock.mockResolvedValueOnce(Response.json([]));
    const { container } = render(<RecentlyPlayed />, { wrapper });

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });
    expect(container.textContent).toBe("");
  });
});
