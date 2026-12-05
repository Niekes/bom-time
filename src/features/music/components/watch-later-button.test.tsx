// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { WatchLaterButton } from "@/features/music/components/watch-later-button";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);

const ID = "dQw4w9WgXcQ";
const SNAPSHOT = {
  title: "Never Gonna Give You Up",
  author: "Rick Astley",
  authorId: "UCuAXFkgsw1L7xaCfnd5JJOw",
  lengthSeconds: 212,
};
// A whole Video carries more than the snapshot; only the snapshot is sent
const VIDEO = { videoId: ID, ...SNAPSHOT, description: "long text" };
const answer = (body: unknown) => Promise.resolve(Response.json(body));
// The button waits, disabled, until the list is loaded
const clickWhenReady = async (name: string) => {
  const button = await screen.findByRole<HTMLButtonElement>("button", { name });
  await waitFor(() => {
    expect(button.disabled).toBe(false);
  });
  fireEvent.click(button);
};
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <IntlWrapper>{children}</IntlWrapper>
  </QueryClientProvider>
);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("WatchLaterButton", () => {
  it("saves the video, then shows it as saved", async () => {
    fetchMock
      .mockReturnValueOnce(answer([]))
      .mockReturnValueOnce(answer({ ok: true }))
      .mockReturnValueOnce(answer([{ videoId: ID, ...SNAPSHOT }]));

    render(<WatchLaterButton video={VIDEO} />, { wrapper });
    await clickWhenReady("Später ansehen");

    expect(await screen.findByRole("button", { name: "Gemerkt", pressed: true })).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(`/api/music/watch-later/${ID}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(SNAPSHOT),
    });
  });

  it("takes a saved video off the list", async () => {
    fetchMock
      .mockReturnValueOnce(answer([{ videoId: ID, ...SNAPSHOT }]))
      .mockReturnValueOnce(answer({ ok: true }))
      .mockReturnValueOnce(answer([]));

    render(<WatchLaterButton video={VIDEO} />, { wrapper });
    await clickWhenReady("Gemerkt");

    expect(await screen.findByRole("button", { name: "Später ansehen" })).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(`/api/music/watch-later/${ID}`, { method: "DELETE" });
  });
});
