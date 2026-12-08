// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { SaveVideoButton } from "@/features/music/components/save-video-button";
import { IntlWrapper } from "@/features/music/utils/test-intl";
import { AppToast, stubDialog } from "@/features/music/utils/test-overlays";

const kept = vi.hoisted(() => ({
  followKeptLists: vi.fn<(ids?: string[]) => Promise<void>>(() => Promise.resolve()),
}));
vi.mock("@/features/music/hooks/kept-lists", () => kept);

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);
stubDialog();
// Says yes in the question that opened
const confirm = async (name: string) => {
  fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name }));
};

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
const NAME = "„Never Gonna Give You Up“ als Favorit markieren";
const clickWhenReady = async () => {
  const button = await screen.findByRole<HTMLButtonElement>("button", { name: NAME });
  await waitFor(() => {
    expect(button.disabled).toBe(false);
  });
  fireEvent.click(button);
};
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

describe("SaveVideoButton", () => {
  it("marks the video as a Favourite with the heart, then shows it pressed, and kept Favourites follow", async () => {
    fetchMock
      .mockReturnValueOnce(answer([]))
      .mockReturnValueOnce(answer({ ok: true }))
      .mockReturnValueOnce(answer([{ videoId: ID, ...SNAPSHOT }]));

    render(<SaveVideoButton video={VIDEO} />, { wrapper });
    await clickWhenReady();

    expect(await screen.findByRole("button", { name: NAME, pressed: true })).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(`/api/music/saved-videos/${ID}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(SNAPSHOT),
    });
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe("Zu den Favoriten hinzugefügt");
    });
    expect(kept.followKeptLists).toHaveBeenCalledWith(["WL"]);
  });

  it("unmarks a Favourite after asking", async () => {
    fetchMock
      .mockReturnValueOnce(answer([{ videoId: ID, ...SNAPSHOT }]))
      .mockReturnValueOnce(answer({ ok: true }))
      .mockReturnValueOnce(answer([]));

    render(<SaveVideoButton video={VIDEO} />, { wrapper });
    await clickWhenReady();
    await confirm("Entfernen");

    expect(await screen.findByRole("button", { name: NAME, pressed: false })).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(`/api/music/saved-videos/${ID}`, { method: "DELETE" });
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe("Aus den Favoriten entfernt");
    });
  });

  it("says so when the heart cannot be saved", async () => {
    fetchMock
      .mockReturnValueOnce(answer([]))
      .mockReturnValueOnce(Promise.resolve(new Response(null, { status: 500 })));

    render(<SaveVideoButton video={VIDEO} />, { wrapper });
    await clickWhenReady();

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe(
        "Das hat nicht geklappt. Bitte versuche es noch einmal.",
      );
    });
  });
});
