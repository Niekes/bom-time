// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { HistoryPanel } from "@/features/music/components/history-panel";
import type { HistoryEntry } from "@/features/music/types/progress";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);

const entry = (videoId: string, title: string): HistoryEntry => ({
  videoId,
  title,
  author: "Rick Astley",
  authorId: "UCuAXFkgsw1L7xaCfnd5JJOw",
  position: 53,
  duration: 212,
  watchedAt: new Date().toISOString(),
});
const answer = (body: unknown) => Promise.resolve(Response.json(body));
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <IntlWrapper>{children}</IntlWrapper>
  </QueryClientProvider>
);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("HistoryPanel", () => {
  it("lists the videos newest first, with how far the user got", async () => {
    fetchMock.mockReturnValueOnce(
      answer([entry("dQw4w9WgXcQ", "Never Gonna Give You Up"), entry("aaaaaaaaaaa", "Older")]),
    );

    render(<HistoryPanel />, { wrapper });

    const links = await screen.findAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/music/watch/dQw4w9WgXcQ",
      "/music/watch/aaaaaaaaaaa",
    ]);
    expect(fetchMock).toHaveBeenCalledWith("/api/music/progress", undefined);
    expect(screen.getAllByText("25 % angesehen")).toHaveLength(2);
    expect(screen.getAllByText(/^Rick Astley · angesehen/)).toHaveLength(2);
  });

  it("removes an entry and shows the list without it", async () => {
    fetchMock
      .mockReturnValueOnce(answer([entry("dQw4w9WgXcQ", "Never Gonna Give You Up")]))
      .mockReturnValueOnce(answer({ ok: true }))
      .mockReturnValueOnce(answer([]));

    render(<HistoryPanel />, { wrapper });
    fireEvent.click(
      await screen.findByRole("button", {
        name: "„Never Gonna Give You Up“ aus dem Verlauf entfernen",
      }),
    );

    expect(await screen.findByText("Hier erscheinen die Videos, die du ansiehst.")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("/api/music/progress/dQw4w9WgXcQ", {
      method: "DELETE",
    });
  });

  it("says so when the history cannot be loaded", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 500 }));

    render(<HistoryPanel />, { wrapper });

    expect((await screen.findByRole("alert")).textContent).toMatch(/Verlauf konnte nicht geladen/);
  });
});
