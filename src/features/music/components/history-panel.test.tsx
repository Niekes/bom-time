// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { HistoryPanel } from "@/features/music/components/history-panel";
import type { HistoryEntry } from "@/features/music/types/progress";
import { IntlWrapper } from "@/features/music/utils/test-intl";
import { AppToast, stubDialog } from "@/features/music/utils/test-overlays";

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);
stubDialog();
// Says yes in the question that opened
const confirm = async (name: string) => {
  fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name }));
};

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
    <IntlWrapper>
      {children}
      <AppToast />
    </IntlWrapper>
  </QueryClientProvider>
);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("HistoryPanel", () => {
  it("lists the videos newest first, each playing alone from the start, with when it was watched", async () => {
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
    // No bar of how far: every video starts at 0:00
    expect(screen.queryByText(/% angesehen/)).toBeNull();
    expect(screen.getAllByText(/^Rick Astley · angesehen/)).toHaveLength(2);
    expect(screen.getAllByRole("listitem")[0]?.textContent).toMatch(
      /^Never Gonna Give You Up.*3:32$/,
    );
  });

  it("removes an entry after asking, says so, and shows the list without it", async () => {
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
    await confirm("Entfernen");

    expect(await screen.findByText("Hier erscheinen die Videos, die du ansiehst.")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("/api/music/progress/dQw4w9WgXcQ", {
      method: "DELETE",
    });
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe("Aus dem Verlauf entfernt");
    });
  });
});

describe("HistoryPanel: failures", () => {
  it("says so when an entry cannot be removed", async () => {
    fetchMock
      .mockReturnValueOnce(answer([entry("dQw4w9WgXcQ", "Never Gonna Give You Up")]))
      .mockResolvedValueOnce(new Response(null, { status: 500 }));

    render(<HistoryPanel />, { wrapper });
    fireEvent.click(
      await screen.findByRole("button", {
        name: "„Never Gonna Give You Up“ aus dem Verlauf entfernen",
      }),
    );
    await confirm("Entfernen");

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe(
        "Das hat nicht geklappt. Bitte versuche es noch einmal.",
      );
    });
  });

  it("says so when the history cannot be loaded", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 500 }));

    render(<HistoryPanel />, { wrapper });

    expect((await screen.findByRole("alert")).textContent).toMatch(/Verlauf konnte nicht geladen/);

    fetchMock.mockResolvedValue(Response.json([entry("dQw4w9WgXcQ", "Never Gonna Give You Up")]));
    fireEvent.click(screen.getByRole("button", { name: "Erneut versuchen" }));
    expect(await screen.findByText("Never Gonna Give You Up")).toBeTruthy();
  });
});
