// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import {
  A,
  B,
  C,
  FOLDERS,
  queryWrapper,
  stubLibraryApi,
} from "@/features/music/utils/folder-test-api";
import { stubDialog } from "@/lib/test-dialog";

stubDialog();
// The folder's delete asks first; this answers it
const confirmDelete = () => {
  fireEvent.click(screen.getByRole("button", { name: "Löschen" }));
};

const replace = vi.fn<(href: string) => void>();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

const { FolderPanel } = await import("@/features/music/components/folder-panel");

const PLAYLIST = {
  playlistId: "PLOHoVaTp8R7dfrJW5pumS0iD_dhlXKv17",
  title: "KPop",
  author: "Top Charts",
  available: true,
};
const VIDEO = {
  videoId: "dQw4w9WgXcQ",
  title: "Never Gonna Give You Up",
  author: "Rick Astley",
  authorId: "UCuAXFkgsw1L7xaCfnd5JJOw",
  lengthSeconds: 212,
};
const library = {
  "/api/music/folders": FOLDERS,
  "/api/music/playlists": [
    { ...PLAYLIST, folderId: A },
    { ...PLAYLIST, playlistId: "PLxePK_DcKeKgkWmn6ZHauu6jAArZ52kZV", title: "Top", folderId: null },
  ],
  "/api/music/saved-videos": [{ ...VIDEO, folderId: A }],
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("FolderPanel", () => {
  it("shows the folder's name, its sub-folders and only the items filed in it", async () => {
    stubLibraryApi(library);
    render(<FolderPanel folderId={A} />, { wrapper: queryWrapper });

    expect((await screen.findByRole("heading", { level: 2 })).textContent).toBe("Chill");
    expect(await screen.findByText("KPop")).toBeTruthy();
    expect(await screen.findByText("Never Gonna Give You Up")).toBeTruthy();
    expect(screen.queryByText("Top")).toBeNull();
    expect(screen.getByRole("link", { name: "Deep" }).getAttribute("href")).toBe(
      `/music/folder/${B}`,
    );
    expect(screen.queryByText("Dieser Ordner ist leer.")).toBeNull();
  });

  it("lists what it holds by name", async () => {
    stubLibraryApi({
      "/api/music/folders": FOLDERS,
      "/api/music/playlists": [
        { ...PLAYLIST, title: "Zoo", folderId: A },
        {
          ...PLAYLIST,
          playlistId: "PLxePK_DcKeKgkWmn6ZHauu6jAArZ52kZV",
          title: "Ant",
          folderId: A,
        },
      ],
      "/api/music/saved-videos": [
        { ...VIDEO, videoId: "zzzzzzzzzzz", title: "Zebra", folderId: A },
        { ...VIDEO, title: "Apple", folderId: A },
      ],
    });
    render(<FolderPanel folderId={A} />, { wrapper: queryWrapper });

    await screen.findByText("Zebra");
    const titles = screen.getAllByText(/^(Apple|Zebra)$/).map((node) => node.textContent);
    expect(titles).toEqual(["Apple", "Zebra"]);
    await screen.findByText("Zoo");
    const playlists = screen.getAllByText(/^(Ant|Zoo)$/).map((node) => node.textContent);
    expect(playlists).toEqual(["Ant", "Zoo"]);
  });

  it("says when it is empty", async () => {
    stubLibraryApi(library);
    render(<FolderPanel folderId={C} />, { wrapper: queryWrapper });

    expect(await screen.findByText("Dieser Ordner ist leer.")).toBeTruthy();
  });
});

describe("FolderPanel: deleting", () => {
  it("deletes the folder once confirmed and opens the level above", async () => {
    const fetchMock = stubLibraryApi(library);
    render(<FolderPanel folderId={B} />, { wrapper: queryWrapper });

    fireEvent.click(await screen.findByRole("button", { name: "Ordner löschen" }));
    expect(fetchMock).not.toHaveBeenCalledWith(`/api/music/folders/${B}`, expect.anything());
    expect(screen.getByRole("alertdialog").textContent).toMatch(/eine Ebene nach oben/);
    confirmDelete();

    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith(`/music/folder/${A}`);
    });
    expect(fetchMock).toHaveBeenCalledWith(`/api/music/folders/${B}`, {
      method: "DELETE",
      headers: { "content-type": "application/json" },
    });
  });

  it("opens the Library after deleting a top folder, and says when deleting failed", async () => {
    const fetchMock = stubLibraryApi(library);
    render(<FolderPanel folderId={C} />, { wrapper: queryWrapper });
    const remove = await screen.findByRole("button", { name: "Ordner löschen" });

    fireEvent.click(remove);
    confirmDelete();
    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith("/music/library");
    });

    fetchMock.mockResolvedValueOnce(Response.json({ error: "x" }, { status: 500 }));
    fireEvent.click(remove);
    confirmDelete();
    expect((await screen.findByRole("alert")).textContent).toMatch(/nicht geklappt/);
  });

  it("says when the folder is gone, or the folders cannot be loaded", async () => {
    stubLibraryApi(library);
    render(<FolderPanel folderId="00000000-0000-4000-8000-0000000000ff" />, {
      wrapper: queryWrapper,
    });
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Diesen Ordner gibt es nicht mehr.",
    );
    cleanup();

    const fetchMock = stubLibraryApi(library);
    fetchMock.mockResolvedValue(Response.json({}, { status: 500 }));
    render(<FolderPanel folderId={A} />, { wrapper: queryWrapper });
    expect((await screen.findByRole("alert")).textContent).toMatch(/nicht geladen/);
  });
});
