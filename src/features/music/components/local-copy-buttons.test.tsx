// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { LocalCopyButtons } from "@/features/music/components/local-copy-buttons";
import type { LocalCopies } from "@/features/music/hooks/use-local-copies";
import type { Video } from "@/features/music/types/video";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const local = vi.hoisted(() => ({
  state: { copies: [], running: new Set(), problems: new Map() } as LocalCopies,
  keepLocally: vi.fn<(meta: unknown) => void>(),
  removeLocalCopy: vi.fn<(copy: unknown) => Promise<void>>(() => Promise.resolve()),
}));
vi.mock("@/features/music/hooks/use-local-copies", async (original) => ({
  // The real check, so a test can take the browser's file support away
  useCanKeepLocally: (await original<typeof import("@/features/music/hooks/use-local-copies")>())
    .useCanKeepLocally,
  useLocalCopies: () => local.state,
  keepLocally: local.keepLocally,
  removeLocalCopy: local.removeLocalCopy,
}));

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);

const ID = "dQw4w9WgXcQ";
const VIDEO = {
  videoId: ID,
  title: "Song",
  author: "Rick",
  lengthSeconds: 212,
} as Video;
const INFO = {
  video: { size: 1_234_000_000, quality: "1080p", state: "none" },
  audio: { size: 84_000_000, state: "none" },
};
const copy = (kind: "video" | "audio", stored: number, size: number | null) => ({
  ...VIDEO,
  kind,
  stored,
  size,
});
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <IntlWrapper>{children}</IntlWrapper>
  </QueryClientProvider>
);
const show = () => render(<LocalCopyButtons video={VIDEO} />, { wrapper });

beforeEach(() => {
  vi.stubGlobal(
    "FileSystemFileHandle",
    class {
      createWritable() {}
    },
  );
  fetchMock.mockImplementation(() => Promise.resolve(Response.json(INFO)));
  local.state = { copies: [], running: new Set(), problems: new Map() };
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("LocalCopyButtons", () => {
  it("offers only the sound copy with its size, and starts it (ADR 0015)", async () => {
    show();

    fireEvent.click(await screen.findByRole("button", { name: /^Audio aufs Gerät \(84/ }));

    expect(screen.queryByRole("button", { name: /Video/ })).toBeNull();
    expect(local.keepLocally).toHaveBeenCalledWith({ ...VIDEO, kind: "audio" });
  });

  it("follows a running transfer and cancels it", async () => {
    local.state = {
      copies: [copy("audio", 21_000_000, 84_000_000)],
      running: new Set([`${ID}-audio`]),
      problems: new Map(),
    };
    show();

    expect(await screen.findByText(/Wird aufs Gerät geladen … 25/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Abbrechen" }));
    expect(local.removeLocalCopy).toHaveBeenCalledWith({ ...VIDEO, kind: "audio" });
  });

  it("starts a running transfer at 0 until its size is known", async () => {
    local.state = { copies: [], running: new Set([`${ID}-audio`]), problems: new Map() };
    show();

    expect(await screen.findByText(/Wird aufs Gerät geladen … 0/)).toBeTruthy();
  });

  it("shows a finished copy", async () => {
    local.state = { copies: [copy("audio", 5, 5)], running: new Set(), problems: new Map() };
    show();

    expect(await screen.findByText("Audio ist auf dem Gerät")).toBeTruthy();
  });
});

describe("LocalCopyButtons, edge cases", () => {
  it("says why a copy stopped", async () => {
    local.state = {
      copies: [],
      running: new Set(),
      problems: new Map([[`${ID}-audio`, "no-space"]]),
    };
    show();

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Auf dem Gerät ist nicht genug Platz.",
    );
  });

  it("says when a transfer failed", async () => {
    local.state = {
      copies: [],
      running: new Set(),
      problems: new Map([[`${ID}-audio`, "failed"]]),
    };
    show();

    expect((await screen.findByRole("alert")).textContent).toContain("nicht geklappt");
  });

  it("offers nothing when the server cannot build the sound", async () => {
    fetchMock.mockImplementation(() => Promise.resolve(Response.json({ ...INFO, audio: null })));
    show();

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("renders nothing on the server, which keeps no files", () => {
    expect(renderToString(wrapper({ children: <LocalCopyButtons video={VIDEO} /> }))).toBe("");
  });

  it("shows nothing where the browser cannot keep files", () => {
    vi.stubGlobal("FileSystemFileHandle", undefined);
    show();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
