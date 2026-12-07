// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import type { LocalCopies } from "@/features/music/hooks/use-local-copies";
import { IntlWrapper } from "@/features/music/utils/test-intl";
import { AppToast } from "@/features/music/utils/test-overlays";

const local = vi.hoisted(() => ({
  state: { copies: [], running: new Set(), problems: new Map() } as LocalCopies,
  keepAllLocally: vi.fn<(metas: unknown[]) => Promise<void>>(() => Promise.resolve()),
  whenKept: vi.fn<(metas: unknown[]) => Promise<boolean>>(() => Promise.resolve(true)),
}));
vi.mock("@/features/music/hooks/use-local-copies", async (original) => ({
  // The real checks, so a test can take the browser's file support away
  ...(await original<typeof import("@/features/music/hooks/use-local-copies")>()),
  useLocalCopies: () => local.state,
  keepAllLocally: local.keepAllLocally,
  whenKept: local.whenKept,
}));

const { KeepPlaylistButton } = await import("@/features/music/components/keep-playlist-button");

const VIDEOS = [
  { videoId: "dQw4w9WgXcQ", title: "One", lengthSeconds: 212, author: "Rick Astley" },
  { videoId: "oHg5SJYRHA0", title: "Two", lengthSeconds: 200, author: "Rick Astley" },
];
const kept = (videoId: string) => ({
  videoId,
  kind: "audio" as const,
  title: "",
  author: "",
  lengthSeconds: 1,
  stored: 5,
  size: 5,
});
const show = (videos = VIDEOS) =>
  render(
    <>
      <KeepPlaylistButton videos={videos} />
      <AppToast />
    </>,
    { wrapper: IntlWrapper },
  );

beforeEach(() => {
  vi.stubGlobal(
    "FileSystemFileHandle",
    class {
      createWritable() {}
    },
  );
  local.state = { copies: [], running: new Set(), problems: new Map() };
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("KeepPlaylistButton", () => {
  it("says when a copy stopped short; the note below says why", async () => {
    local.whenKept.mockResolvedValueOnce(false);
    show();

    fireEvent.click(screen.getByRole("button", { name: "Alle aufs Gerät" }));

    await waitFor(() => {
      expect(local.whenKept).toHaveBeenCalledOnce();
    });
    expect(screen.getByRole("status").textContent).toBe(
      "Das hat nicht geklappt. Bitte versuche es noch einmal.",
    );
  });

  it("keeps every video's sound, each video once, and says so once all are there", async () => {
    show([...VIDEOS, VIDEOS[0] as (typeof VIDEOS)[0]]);

    fireEvent.click(screen.getByRole("button", { name: "Alle aufs Gerät" }));

    expect(local.keepAllLocally).toHaveBeenCalledWith([
      { ...VIDEOS[0], kind: "audio" },
      { ...VIDEOS[1], kind: "audio" },
    ]);
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe("Alles ist auf dem Gerät");
    });
  });

  it("counts the videos kept while it runs, and says when all are there", () => {
    local.state = {
      copies: [kept("dQw4w9WgXcQ")],
      running: new Set(["oHg5SJYRHA0-audio"]),
      problems: new Map(),
    };
    const { rerender } = show();
    const button = screen.getByRole<HTMLButtonElement>("button");
    expect(button.textContent).toBe("Wird aufs Gerät geladen … 1 von 2");
    expect(button.disabled).toBe(true);

    local.state = { ...local.state, copies: [kept("dQw4w9WgXcQ"), kept("oHg5SJYRHA0")] };
    rerender(<KeepPlaylistButton videos={VIDEOS} />);
    expect(screen.getByText("Alles ist auf dem Gerät", { selector: "p" })).toBeTruthy();
  });
});

describe("KeepPlaylistButton: done and stopped", () => {
  it("counts a video kept with its picture, and one the server cannot build, as done", () => {
    local.state = {
      copies: [{ ...kept("dQw4w9WgXcQ"), kind: "video" }],
      running: new Set(),
      problems: new Map([["oHg5SJYRHA0-audio", "unavailable"]]),
    };
    show();

    expect(screen.getByText("Alles ist auf dem Gerät", { selector: "p" })).toBeTruthy();
    expect(screen.getByText("1 Video ist nicht verfügbar und bleibt weg.")).toBeTruthy();
  });

  it("says when a transfer failed, once nothing runs", () => {
    local.state = {
      copies: [],
      running: new Set(),
      problems: new Map([["dQw4w9WgXcQ-audio", "failed"]]),
    };
    show();

    expect(screen.getByRole("alert").textContent).toBe(
      "Das Laden aufs Gerät hat nicht geklappt. Tippe noch einmal.",
    );
  });
});

describe("KeepPlaylistButton: a full phone", () => {
  it("says when the phone is full", () => {
    local.state = {
      copies: [],
      running: new Set(),
      problems: new Map([["dQw4w9WgXcQ-audio", "no-space"]]),
    };
    show();

    expect(screen.getByRole("alert").textContent).toBe("Auf dem Gerät ist nicht genug Platz.");
  });
});

describe("KeepPlaylistButton: nothing to show", () => {
  it("shows nothing where the browser cannot keep files, before the copies are read, or for no videos", () => {
    show([]);
    local.state = { ...local.state, copies: null };
    show();
    vi.stubGlobal("FileSystemFileHandle", undefined);
    local.state = { ...local.state, copies: [] };
    show();

    expect(screen.queryByRole("button")).toBeNull();
  });

  it("renders nothing on the server, which keeps no files", () => {
    expect(
      renderToString(
        <IntlWrapper>
          <KeepPlaylistButton videos={VIDEOS} />
        </IntlWrapper>,
      ),
    ).toBe("");
  });
});
