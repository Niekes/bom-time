// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { MoveToFolder } from "@/features/music/components/move-to-folder";
import {
  A,
  B,
  C,
  FOLDERS,
  queryWrapper,
  stubLibraryApi,
} from "@/features/music/utils/folder-test-api";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const options = () =>
  screen.getAllByRole("option").map((option) => [option.getAttribute("value"), option.textContent]);

describe("MoveToFolder", () => {
  it("moves a saved item into any folder, named with its parents, or to the top", async () => {
    const fetchMock = stubLibraryApi({ "/api/music/folders": FOLDERS });
    render(<MoveToFolder item={{ kind: "playlist", id: "PL1" }} title="KPop" current={null} />, {
      wrapper: queryWrapper,
    });

    const picker = await screen.findByRole("combobox", { name: "„KPop“ verschieben nach" });
    expect(options()).toEqual([
      ["", "Bibliothek (oberste Ebene)"],
      [A, "Chill"],
      [B, "Chill / Deep"],
      [C, "Party"],
    ]);
    fireEvent.change(picker, { target: { value: B } });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/api/music/playlists/PL1", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ folderId: B }),
      });
    });
  });

  it("offers a folder no place inside itself, and moves it by its parent", async () => {
    const fetchMock = stubLibraryApi({ "/api/music/folders": FOLDERS });
    render(<MoveToFolder item={{ kind: "folder", id: A }} title="Chill" current={null} />, {
      wrapper: queryWrapper,
    });

    fireEvent.change(await screen.findByRole("combobox"), { target: { value: C } });

    expect(options().map(([value]) => value)).toEqual(["", C]);
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(`/api/music/folders/${A}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ parentId: C }),
      });
    });
  });
});

describe("MoveToFolder: edge cases", () => {
  it("says when a move failed", async () => {
    const fetchMock = stubLibraryApi({ "/api/music/folders": FOLDERS });
    render(<MoveToFolder item={{ kind: "video", id: "dQw4w9WgXcQ" }} title="Song" current={A} />, {
      wrapper: queryWrapper,
    });
    const picker = await screen.findByRole("combobox");
    fetchMock.mockResolvedValueOnce(Response.json({ error: "not-found" }, { status: 404 }));

    fireEvent.change(picker, { target: { value: "" } });

    expect((await screen.findByRole("alert")).textContent).toMatch(/nicht geklappt/);
  });

  it("shows nothing before the user has folders", async () => {
    const fetchMock = stubLibraryApi({ "/api/music/folders": [] });
    const { container } = render(
      <MoveToFolder item={{ kind: "video", id: "dQw4w9WgXcQ" }} title="Song" current={null} />,
      { wrapper: queryWrapper },
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });
    expect(container.textContent).toBe("");
  });
});
