// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { DownloadButtons } from "@/features/music/components/download-buttons";
import type { DownloadInfo } from "@/features/music/types/download";
import { IntlWrapper } from "@/features/music/utils/test-intl";
import { stubDialog } from "@/lib/test-dialog";

stubDialog();

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);

const ID = "dQw4w9WgXcQ";
const info = (video: string, audio = "none"): DownloadInfo => ({
  video: { size: 1_234_000_000, quality: "1080p", state: video as "none" },
  audio: { size: 84_000_000, state: audio as "none" },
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
  Reflect.deleteProperty(navigator, "standalone");
  Reflect.deleteProperty(navigator, "connection");
});

describe("DownloadButtons", () => {
  it("prepares the video on the server, then offers it to save", async () => {
    fetchMock
      .mockReturnValueOnce(answer(info("none")))
      .mockReturnValueOnce(answer({ state: "building" }))
      .mockReturnValueOnce(answer(info("ready")));

    render(<DownloadButtons videoId={ID} />, { wrapper });
    expect(await screen.findByRole("button", { name: "Audio herunterladen (84 MB)" })).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Video herunterladen (1080p, 1,2\u00a0GB)" }),
    );

    const save = await screen.findByRole("link", { name: "Video speichern (1,2\u00a0GB)" });
    expect(save.getAttribute("href")).toBe(`/api/music/download/${ID}/video`);
    expect(fetchMock).toHaveBeenCalledWith(`/api/music/download/${ID}/video`, { method: "PUT" });
  });

  it("shows a Download being prepared as busy", async () => {
    fetchMock.mockReturnValue(answer(info("building")));

    render(<DownloadButtons videoId={ID} />, { wrapper });

    const busy = await screen.findByRole<HTMLButtonElement>("button", {
      name: "Wird vorbereitet …",
    });
    expect(busy.disabled).toBe(true);
  });

  it("says when preparing failed, and offers to try again", async () => {
    fetchMock.mockReturnValue(answer(info("failed")));

    render(<DownloadButtons videoId={ID} />, { wrapper });

    expect(await screen.findByText(/Vorbereitung ist fehlgeschlagen/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Video herunterladen/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Audio herunterladen/ }));
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(`/api/music/download/${ID}/audio`, { method: "PUT" });
    });
  });
});

describe("saving a Download", () => {
  it("asks before saving when it cannot tell the phone is on Wi-Fi", async () => {
    fetchMock.mockReturnValue(answer(info("none", "ready")));

    render(<DownloadButtons videoId={ID} />, { wrapper });
    const save = await screen.findByRole("link", { name: "Audio speichern (84 MB)" });

    expect(fireEvent.click(save)).toBe(false);
    expect(screen.getByRole("alertdialog", { name: "Mobile Daten nutzen?" }).textContent).toContain(
      "84 MB herunterladen? Ohne WLAN geht das über deine mobilen Daten.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Abbrechen" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("saves straight away on Wi-Fi, and asks on mobile data", async () => {
    fetchMock.mockReturnValue(answer(info("none", "ready")));
    const connection = { type: "wifi" };
    Object.defineProperty(navigator, "connection", { value: connection, configurable: true });

    render(<DownloadButtons videoId={ID} />, { wrapper });
    const save = await screen.findByRole("link", { name: "Audio speichern (84 MB)" });
    expect(fireEvent.click(save)).toBe(true);
    expect(screen.queryByRole("alertdialog")).toBeNull();

    connection.type = "cellular";
    expect(fireEvent.click(save)).toBe(false);
    expect(screen.getByRole("alertdialog").textContent).toContain(
      "Kein WLAN. Trotzdem 84 MB über deine mobilen Daten herunterladen?",
    );
    // Confirming saves it: the link is clicked once more, and goes through
    const clicks: Event[] = [];
    save.addEventListener("click", (event) => clicks.push(event));
    fireEvent.click(screen.getByRole("button", { name: "Herunterladen" }));
    expect(clicks.map((event) => event.defaultPrevented)).toEqual([false]);
  });

  it("renders the Download buttons on the server, where it cannot be the home-screen app", () => {
    fetchMock.mockReturnValue(answer(info("none")));

    expect(renderToString(wrapper({ children: <DownloadButtons videoId={ID} /> }))).not.toContain(
      "Safari",
    );
  });
});

describe("DownloadButtons in the iPhone home-screen app", () => {
  it("does nothing when the share sheet is closed", async () => {
    Object.defineProperty(navigator, "standalone", { value: true, configurable: true });
    const share = vi.fn<(data: ShareData) => Promise<void>>().mockRejectedValue(new Error("abort"));
    Object.defineProperty(navigator, "share", { value: share, configurable: true });

    render(<DownloadButtons videoId={ID} />, { wrapper });
    fireEvent.click(await screen.findByRole("button", { name: "In Safari herunterladen" }));

    await vi.waitFor(() => {
      expect(share).toHaveBeenCalled();
    });
    expect(screen.queryByText(/öffne ihn in Safari/)).toBeNull();
  });

  it("hands the page to Safari inside the iPhone home-screen app", async () => {
    Object.defineProperty(navigator, "standalone", { value: true, configurable: true });
    const share = vi.fn<(data: ShareData) => Promise<void>>().mockResolvedValue();
    Object.defineProperty(navigator, "share", { value: share, configurable: true });

    render(<DownloadButtons videoId={ID} />, { wrapper });
    fireEvent.click(await screen.findByRole("button", { name: "In Safari herunterladen" }));

    expect(await screen.findByText(/öffne ihn in Safari/)).toBeTruthy();
    expect(share).toHaveBeenCalledWith({ url: window.location.href });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
