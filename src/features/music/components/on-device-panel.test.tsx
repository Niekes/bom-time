// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { LocalCopyResumer } from "@/features/music/components/local-copy-resumer";
import { OnDevicePanel } from "@/features/music/components/on-device-panel";
import type { LocalCopies } from "@/features/music/hooks/use-local-copies";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const local = vi.hoisted(() => ({
  state: { copies: null, running: new Set(), problems: new Map() } as LocalCopies,
  removeLocalCopy: vi.fn<(copy: unknown) => Promise<void>>(() => Promise.resolve()),
  useResumeLocalCopies: vi.fn<() => void>(),
}));
vi.mock("@/features/music/hooks/use-local-copies", () => ({
  useLocalCopies: () => local.state,
  removeLocalCopy: local.removeLocalCopy,
  useResumeLocalCopies: local.useResumeLocalCopies,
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
    <IntlWrapper>{children}</IntlWrapper>
  </QueryClientProvider>
);
const show = (copies: LocalCopies["copies"]) => {
  local.state = { ...local.state, copies };
  return render(<OnDevicePanel />, { wrapper });
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("OnDevicePanel", () => {
  it("lists the copies with their size or how far they are, and deletes one", async () => {
    estimate.mockResolvedValue({ usage: 1_500_000_000, quota: 60_000_000_000 });
    show([
      { ...COPY, stored: 1_234_000_000, size: 1_234_000_000 },
      { ...COPY, kind: "audio", stored: 21_000_000, size: 84_000_000 },
      { ...COPY, videoId: "other", stored: 0, size: null },
    ]);

    expect(await screen.findByText("1,5 GB belegt, 58,5 GB frei")).toBeTruthy();
    expect(screen.getByText("Video · 1,2 GB")).toBeTruthy();
    expect(screen.getByText("Audio · 25 %")).toBeTruthy();
    expect(screen.getByText("Video · 0 %")).toBeTruthy();
    fireEvent.click(
      screen.getAllByRole("button", { name: "„Song“ vom Gerät löschen" })[0] as HTMLElement,
    );
    expect(local.removeLocalCopy).toHaveBeenCalledWith({
      ...COPY,
      stored: 1_234_000_000,
      size: 1_234_000_000,
    });
  });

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
  it("resumes unfinished copies and shows nothing", () => {
    const { container } = render(<LocalCopyResumer />);

    expect(local.useResumeLocalCopies).toHaveBeenCalled();
    expect(container.innerHTML).toBe("");
  });
});
