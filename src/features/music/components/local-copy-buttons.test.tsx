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
vi.mock("@/features/music/hooks/use-local-copies", () => ({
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
  it("offers both copies with their sizes and starts one", async () => {
    show();

    fireEvent.click(await screen.findByRole("button", { name: "Video aufs Gerät (1,2 GB)" }));

    expect(screen.getByRole("button", { name: "Audio aufs Gerät (84 MB)" })).toBeTruthy();
    expect(local.keepLocally).toHaveBeenCalledWith({ ...VIDEO, kind: "video" });
  });

  it("follows a running transfer and cancels it", async () => {
    local.state = {
      copies: [copy("audio", 21_000_000, 84_000_000)],
      running: new Set([`${ID}-audio`, `${ID}-video`]),
      problems: new Map(),
    };
    show();

    expect(await screen.findByText("Wird aufs Gerät geladen … 25 %")).toBeTruthy();
    expect(screen.getByText("Wird aufs Gerät geladen … 0 %")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Abbrechen" })[1] as HTMLElement);
    expect(local.removeLocalCopy).toHaveBeenCalledWith({ ...VIDEO, kind: "audio" });
  });

  it("shows a finished copy, and why another stopped", async () => {
    local.state = {
      copies: [copy("video", 5, 5)],
      running: new Set(),
      problems: new Map([[`${ID}-audio`, "no-space"]]),
    };
    show();

    expect(await screen.findByText("Video ist auf dem Gerät")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toBe("Auf dem Gerät ist nicht genug Platz.");
  });
});

describe("LocalCopyButtons, edge cases", () => {
  it("says when a transfer failed", async () => {
    local.state = {
      copies: [],
      running: new Set(),
      problems: new Map([[`${ID}-video`, "failed"]]),
    };
    fetchMock.mockImplementation(() => Promise.resolve(Response.json({ ...INFO, audio: null })));
    show();

    expect((await screen.findByRole("alert")).textContent).toContain("nicht geklappt");
  });

  it("offers only the copies the server can build", async () => {
    fetchMock.mockImplementation(() => Promise.resolve(Response.json({ ...INFO, video: null })));
    show();

    expect(await screen.findByRole("button", { name: "Audio aufs Gerät (84 MB)" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Video/ })).toBeNull();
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
