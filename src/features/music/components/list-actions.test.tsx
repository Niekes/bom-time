// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import type { LocalCopies } from "@/features/music/hooks/use-local-copies";
import { IntlWrapper } from "@/features/music/utils/test-intl";
import { AppToast, stubDialog } from "@/features/music/utils/test-overlays";

stubDialog();

const local = vi.hoisted(() => ({
  state: { copies: [], running: new Set(), problems: new Map() } as LocalCopies,
  whenKept: vi.fn<(metas: unknown[]) => Promise<boolean>>(() => Promise.resolve(true)),
}));
vi.mock("@/features/music/hooks/use-local-copies", async (original) => ({
  // The real checks, so a test can take the browser's file support away
  ...(await original<typeof import("@/features/music/hooks/use-local-copies")>()),
  useLocalCopies: () => local.state,
  whenKept: local.whenKept,
}));

const lists = vi.hoisted(() => ({
  kept: false as boolean | null,
  keepList: vi.fn<(id: string, metas: unknown[]) => Promise<void>>(() => Promise.resolve()),
  adoptList: vi.fn<(id: string, metas: unknown[]) => Promise<void>>(() => Promise.resolve()),
  stopKeeping: vi.fn<(id: string) => Promise<void>>(() => Promise.resolve()),
}));
vi.mock("@/features/music/hooks/kept-lists", () => ({
  useIsKept: () => lists.kept,
  keepList: lists.keepList,
  adoptList: lists.adoptList,
  stopKeeping: lists.stopKeeping,
}));

const { ListActions } = await import("@/features/music/components/list-actions");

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
// The status line stands above the row that the device button ends
const isAboveDeviceButton = (text: string) => {
  const line = screen.getByText(text);
  const toggle = screen.getByRole("button", { name: /aufs Gerät/ });
  return Boolean(line.compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING);
};
// Taps the device button, then says yes in the question it opens
const keepAfterAsking = async () => {
  fireEvent.click(screen.getByRole("button", { name: "Alle aufs Gerät" }));
  const question = await screen.findByRole("alertdialog");
  expect(question.textContent).toMatch(/Alle aufs Gerät laden\?/);
  const yes = within(question).getByRole("button", { name: "Laden" });
  // Not red: keeping deletes nothing
  expect(yes.className).not.toMatch(/destructive/);
  fireEvent.click(yes);
};
const show = (videos = VIDEOS) =>
  render(
    <>
      <ListActions listId="PL1" videos={videos} />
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
  lists.kept = false;
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("ListActions", () => {
  it("says when a copy stopped short; the note below says why", async () => {
    local.whenKept.mockResolvedValueOnce(false);
    show();

    await keepAfterAsking();

    await waitFor(() => {
      expect(local.whenKept).toHaveBeenCalledOnce();
    });
    expect(screen.getByRole("status").textContent).toBe(
      "Das hat nicht geklappt. Bitte versuche es noch einmal.",
    );
  });

  it("keeps every video's sound, each video once, after asking, and says so once all are there", async () => {
    show([...VIDEOS, VIDEOS[0] as (typeof VIDEOS)[0]]);

    await keepAfterAsking();

    expect(lists.keepList).toHaveBeenCalledWith("PL1", [
      { ...VIDEOS[0], kind: "audio" },
      { ...VIDEOS[1], kind: "audio" },
    ]);
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe("Alles ist auf dem Gerät");
    });
  });

  it("says above the row how far a Kept List got while it runs, and nothing once all are there", () => {
    local.state = {
      copies: [kept("dQw4w9WgXcQ")],
      running: new Set(["oHg5SJYRHA0-audio"]),
      problems: new Map(),
    };
    lists.kept = true;
    const { rerender } = show();
    expect(isAboveDeviceButton("Wird aufs Gerät geladen … 1 von 2")).toBe(true);
    expect(screen.getByText(/^Wird aufs Gerät/).className).toMatch(/motion-safe:animate-pulse/);
    expect(screen.queryByRole("button", { name: "Alle aufs Gerät" })).toBeNull();

    local.state = { ...local.state, copies: [kept("dQw4w9WgXcQ"), kept("oHg5SJYRHA0")] };
    rerender(<ListActions listId="PL1" videos={VIDEOS} />);
    // The device button's icon says it is kept
    expect(screen.queryByText(/von 2/)).toBeNull();
  });

  it("says how far a Kept List got once its copying stopped short, and copies again on a tap", () => {
    // As after a reload: the phone no longer knows why the copying stopped
    local.state = { copies: [kept("dQw4w9WgXcQ")], running: new Set(), problems: new Map() };
    lists.kept = true;
    show();

    expect(isAboveDeviceButton("1 von 2 auf dem Gerät")).toBe(true);
    expect(screen.getByText("1 von 2 auf dem Gerät").className).not.toMatch(/animate-pulse/);
    fireEvent.click(screen.getByRole("button", { name: "Noch einmal" }));
    expect(lists.keepList).toHaveBeenCalledOnce();
  });
});

describe("ListActions: a list that only shares videos with a Kept List", () => {
  it("offers keeping it, and says nothing of the copies the other list is making", () => {
    local.state = {
      copies: [],
      running: new Set(["oHg5SJYRHA0-audio"]),
      problems: new Map([
        ["dQw4w9WgXcQ-audio", "unavailable"],
        ["oHg5SJYRHA0-audio", "no-space"],
      ]),
    };
    const { rerender } = show();
    const offered = () => {
      const button = screen.getByRole<HTMLButtonElement>("button", { name: "Alle aufs Gerät" });
      expect(button.disabled).toBe(false);
      expect(screen.queryByRole("alert")).toBeNull();
      expect(screen.queryByText(/nicht verfügbar/)).toBeNull();
    };
    offered();

    // Nor while the phone cannot yet tell whether it keeps the list
    lists.kept = null;
    rerender(<ListActions listId="PL1" videos={VIDEOS} />);
    offered();
  });

  it("is taken up once all its videos are on the phone but those another list found unavailable", () => {
    local.state = {
      copies: [kept("dQw4w9WgXcQ")],
      running: new Set(),
      problems: new Map([["oHg5SJYRHA0-audio", "unavailable"]]),
    };
    show();

    expect(lists.adoptList).toHaveBeenCalledOnce();
  });
});

describe("ListActions: a Kept List", () => {
  it("makes a list already wholly on the phone a Kept List", () => {
    local.state = {
      copies: [kept("dQw4w9WgXcQ"), kept("oHg5SJYRHA0")],
      running: new Set(),
      problems: new Map(),
    };
    show();

    expect(lists.adoptList).toHaveBeenCalledWith("PL1", [
      { ...VIDEOS[0], kind: "audio" },
      { ...VIDEOS[1], kind: "audio" },
    ]);
  });

  it("waits to take a list up until it can tell whether this phone keeps it", () => {
    local.state = {
      copies: [kept("dQw4w9WgXcQ"), kept("oHg5SJYRHA0")],
      running: new Set(),
      problems: new Map(),
    };
    lists.kept = null;
    show();

    expect(lists.adoptList).not.toHaveBeenCalled();
    // It looks kept: no device button offers keeping it again, nor stopping
    expect(screen.queryByRole("button", { name: /aufs Gerät/ })).toBeNull();
  });

  it("offers keeping again a list this phone stopped, though another Kept List holds all its videos", async () => {
    local.state = {
      copies: [kept("dQw4w9WgXcQ"), kept("oHg5SJYRHA0")],
      running: new Set(),
      problems: new Map(),
    };
    show();

    await keepAfterAsking();

    expect(lists.keepList).toHaveBeenCalledWith("PL1", [
      { ...VIDEOS[0], kind: "audio" },
      { ...VIDEOS[1], kind: "audio" },
    ]);
  });

  it("stops keeping a Kept List after asking", async () => {
    lists.kept = true;
    show();

    fireEvent.click(screen.getByRole("button", { name: "Nicht mehr aufs Gerät" }));
    fireEvent.click(await screen.findByRole("button", { name: "Löschen" }));

    expect(lists.stopKeeping).toHaveBeenCalledWith("PL1");
    expect(lists.adoptList).not.toHaveBeenCalled();
  });
});

describe("ListActions: done and stopped", () => {
  it("counts a video kept with its picture, and one the server cannot build, as done", () => {
    local.state = {
      copies: [{ ...kept("dQw4w9WgXcQ"), kind: "video" }],
      running: new Set(),
      problems: new Map([["oHg5SJYRHA0-audio", "unavailable"]]),
    };
    lists.kept = true;
    show();

    expect(screen.queryByText(/von 2/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Noch einmal" })).toBeNull();
    expect(screen.getByText("1 Song ist nicht verfügbar und bleibt weg.")).toBeTruthy();
  });

  it("says when a transfer failed, once nothing runs, and copies again on a tap without asking", () => {
    local.state = {
      copies: [],
      running: new Set(),
      problems: new Map([["dQw4w9WgXcQ-audio", "failed"]]),
    };
    lists.kept = true;
    show();

    expect(screen.getByRole("alert").textContent).toBe("Das Laden aufs Gerät hat nicht geklappt.");
    fireEvent.click(screen.getByRole("button", { name: "Noch einmal" }));

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(lists.keepList).toHaveBeenCalledWith("PL1", [
      { ...VIDEOS[0], kind: "audio" },
      { ...VIDEOS[1], kind: "audio" },
    ]);
  });
});

describe("ListActions: a full phone", () => {
  it("says when the phone is full, and copies again on a tap once nothing runs", () => {
    local.state = {
      copies: [],
      running: new Set(),
      problems: new Map([["dQw4w9WgXcQ-audio", "no-space"]]),
    };
    lists.kept = true;
    show();

    expect(screen.getByRole("alert").textContent).toBe("Auf dem Gerät ist nicht genug Platz.");
    fireEvent.click(screen.getByRole("button", { name: "Noch einmal" }));
    expect(lists.keepList).toHaveBeenCalledOnce();
  });

  it("offers no second try while copies are still on their way", () => {
    local.state = {
      copies: [],
      running: new Set(["oHg5SJYRHA0-audio"]),
      problems: new Map([["dQw4w9WgXcQ-audio", "no-space"]]),
    };
    lists.kept = true;
    show();

    expect(screen.getByRole("alert").textContent).toBe("Auf dem Gerät ist nicht genug Platz.");
    expect(screen.queryByRole("button", { name: "Noch einmal" })).toBeNull();
  });
});

describe("ListActions: no device button", () => {
  it("offers no device button where the browser cannot keep files, before the copies are read, or for no videos", () => {
    show([]);
    local.state = { ...local.state, copies: null };
    show();
    vi.stubGlobal("FileSystemFileHandle", undefined);
    local.state = { ...local.state, copies: [] };
    show();

    expect(screen.queryByRole("button")).toBeNull();
  });

  it("renders only the caller's buttons on the server, which keeps no files", () => {
    const html = renderToString(
      <IntlWrapper>
        <ListActions listId="PL1" videos={VIDEOS}>
          <p>Play</p>
        </ListActions>
      </IntlWrapper>,
    );

    expect(html).toContain("Play");
    expect(html).not.toContain("Gerät");
  });
});
