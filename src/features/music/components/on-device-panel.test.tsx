// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentProps, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { LocalCopyResumer } from "@/features/music/components/local-copy-resumer";
import { OnDevicePanel } from "@/features/music/components/on-device-panel";
import type { LocalCopies } from "@/features/music/hooks/use-local-copies";
import { IntlWrapper } from "@/features/music/utils/test-intl";
import { AppToast, stubDialog } from "@/features/music/utils/test-overlays";

stubDialog();

const local = vi.hoisted(() => ({
  state: { copies: null, running: new Set(), problems: new Map() } as LocalCopies,
  removeCopiesOf: vi.fn<(videoId: string) => Promise<void>>(() => Promise.resolve()),
  useResumeLocalCopies: vi.fn<() => void>(),
  useWakeLockWhileCopying: vi.fn<() => void>(),
}));
vi.mock("@/features/music/hooks/use-local-copies", () => ({
  useLocalCopies: () => local.state,
  removeCopiesOf: local.removeCopiesOf,
  useResumeLocalCopies: local.useResumeLocalCopies,
  useWakeLockWhileCopying: local.useWakeLockWhileCopying,
}));

// The Kept Lists on the phone, with the real check of which videos they hold
const kept = vi.hoisted(() => ({
  lists: [] as { videoIds: string[] }[],
  deleteEverything: vi.fn<() => Promise<void>>(() => Promise.resolve()),
}));
vi.mock("@/features/music/hooks/kept-lists", async (original) => ({
  ...(await original<typeof import("@/features/music/hooks/kept-lists")>()),
  useKeptLists: () => kept.lists,
  deleteEverything: kept.deleteEverything,
}));

const estimate = vi.fn<() => Promise<StorageEstimate>>();
vi.stubGlobal("navigator", { storage: { estimate } });

const COPY = {
  videoId: "dQw4w9WgXcQ",
  title: "Song",
  author: "Rick",
  lengthSeconds: 212,
  kind: "video" as const,
};
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <IntlWrapper>
      {children}
      <AppToast />
    </IntlWrapper>
  </QueryClientProvider>
);
const show = (copies: LocalCopies["copies"], props: ComponentProps<typeof OnDevicePanel> = {}) => {
  local.state = { ...local.state, copies };
  return render(<OnDevicePanel {...props} />, { wrapper });
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  kept.lists = [];
});

const FINISHED = { ...COPY, stored: 1_234_000_000, size: 1_234_000_000 };

describe("OnDevicePanel", () => {
  it("lists one row per video with its copies' size or how far they are, and deletes them after asking", async () => {
    estimate.mockResolvedValue({ usage: 1_500_000_000, quota: 60_000_000_000 });
    const audio = { ...COPY, kind: "audio" as const, stored: 21_000_000, size: 84_000_000 };
    show([FINISHED, audio, { ...COPY, videoId: "other", stored: 0, size: null }], {
      list: "LOCAL",
    });

    expect(await screen.findByText("1,5 GB belegt, 58,5 GB frei")).toBeTruthy();
    // Spaces as read: the numbers' own are no-break spaces. Each row's closed confirm is left out
    const rows = screen
      .getAllByRole("listitem")
      .map((row) => row.textContent.replace(/„.*$/u, "").replace(/\s/gu, " "));
    expect(rows).toEqual(["SongRickVideo · 1,2 GB · Audio · 25 %3:32", "SongRickVideo · 0 %3:32"]);
    // A finished one plays from the list given (Offline: the phone's copies), one still coming alone
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/music/watch/dQw4w9WgXcQ?list=LOCAL",
      "/music/watch/other",
    ]);
    fireEvent.click(
      screen.getAllByRole("button", { name: "„Song“ vom Gerät löschen" })[0] as HTMLElement,
    );
    expect(local.removeCopiesOf).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Löschen" }));
    // Every kind of the video's copies, as stopping a Kept List deletes them
    expect(local.removeCopiesOf).toHaveBeenCalledExactlyOnceWith("dQw4w9WgXcQ");
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe("Vom Gerät gelöscht");
    });
  });

  it("offers no delete for a video a Kept List holds: only stopping that list deletes it", () => {
    estimate.mockReturnValue(new Promise(() => {}));
    kept.lists = [{ videoIds: ["dQw4w9WgXcQ"] }];
    show([FINISHED, { ...COPY, videoId: "other", title: "Loose", stored: 1, size: 1 }]);

    expect(screen.queryByRole("button", { name: "„Song“ vom Gerät löschen" })).toBeNull();
    expect(screen.getByRole("button", { name: "„Loose“ vom Gerät löschen" })).toBeTruthy();
  });

  it("puts the finished copies first, in Autoplay's order, and plays each alone without a list", () => {
    estimate.mockReturnValue(new Promise(() => {}));
    show([
      { ...COPY, videoId: "other", stored: 0, size: null },
      { ...COPY, stored: 1, size: 1 },
      { ...COPY, videoId: "aaaaaaaaaaa", title: "Another", stored: 1, size: 1 },
    ]);

    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/music/watch/aaaaaaaaaaa",
      "/music/watch/dQw4w9WgXcQ",
      "/music/watch/other",
    ]);
  });
});

describe("OnDevicePanel, when deleting fails", () => {
  it("says so when a copy cannot be deleted", async () => {
    estimate.mockReturnValue(new Promise(() => {}));
    local.removeCopiesOf.mockRejectedValueOnce(new Error("no storage"));
    show([FINISHED]);

    fireEvent.click(screen.getByRole("button", { name: "„Song“ vom Gerät löschen" }));
    fireEvent.click(screen.getByRole("button", { name: "Löschen" }));

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe(
        "Das hat nicht geklappt. Bitte versuche es noch einmal.",
      );
    });
  });
});

describe("OnDevicePanel, deleting everything", () => {
  const EVERYTHING = "Alles vom Handy löschen";

  it("offers it below the storage line, though nothing is listed, and deletes after asking", async () => {
    estimate.mockResolvedValue({ usage: 1_500_000_000, quota: 60_000_000_000 });
    // A delete that failed leaves files no list shows
    const { container } = show([], { deleteAll: true });

    await screen.findByText("1,5 GB belegt, 58,5 GB frei");
    expect(container.textContent).toMatch(/frei.*Alles vom Handy löschen.*Noch nichts/su);
    fireEvent.click(screen.getByRole("button", { name: EVERYTHING }));
    expect(kept.deleteEverything).not.toHaveBeenCalled();
    estimate.mockResolvedValue({ usage: 0, quota: 60_000_000_000 });
    fireEvent.click(screen.getByRole("button", { name: "Löschen" }));

    expect(kept.deleteEverything).toHaveBeenCalledOnce();
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe("Alles vom Handy gelöscht");
    });
    // Read again though the list was empty before as after: the space the hidden files took is free
    expect(await screen.findByText("0 MB belegt, 60 GB frei")).toBeTruthy();
  });

  it("says so when the phone refuses, and is not offered where it is not asked for", async () => {
    estimate.mockReturnValue(new Promise(() => {}));
    kept.deleteEverything.mockRejectedValueOnce(new Error("refused"));
    show([FINISHED], { deleteAll: true });

    fireEvent.click(screen.getByRole("button", { name: EVERYTHING }));
    fireEvent.click(screen.getByRole("button", { name: "Löschen" }));
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe(
        "Das hat nicht geklappt. Bitte versuche es noch einmal.",
      );
    });

    // Offline: what is on the phone is all there is to play
    cleanup();
    show([FINISHED], { list: "LOCAL" });
    expect(screen.queryByRole("button", { name: EVERYTHING })).toBeNull();
  });
});

describe("OnDevicePanel, empty or loading", () => {
  it("says when there is nothing, and leaves out a missing estimate", async () => {
    estimate.mockResolvedValue({});
    show([]);

    expect(await screen.findByText("0 MB belegt, 0 MB frei")).toBeTruthy();
    expect(screen.getByText(/Noch nichts auf dem Gerät/)).toBeTruthy();
  });

  it("waits for the copies to be read", () => {
    estimate.mockReturnValue(new Promise(() => {}));
    const { container } = show(null);

    expect(container.textContent).not.toContain("Noch nichts");
  });
});

describe("LocalCopyResumer", () => {
  it("resumes unfinished copies, keeps the screen on while they copy, and shows nothing", () => {
    const { container } = render(<LocalCopyResumer />);

    expect(local.useResumeLocalCopies).toHaveBeenCalled();
    expect(local.useWakeLockWhileCopying).toHaveBeenCalled();
    expect(container.innerHTML).toBe("");
  });
});
