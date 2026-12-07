// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { NewFolderForm } from "@/features/music/components/new-folder-form";
import { A, queryWrapper, stubLibraryApi } from "@/features/music/utils/folder-test-api";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("NewFolderForm", () => {
  it("makes a folder inside the given one and empties the field", async () => {
    const fetchMock = stubLibraryApi({});
    render(<NewFolderForm parentId={A} />, { wrapper: queryWrapper });
    const field = screen.getByRole<HTMLInputElement>("textbox", { name: "Neuer Ordner" });

    fireEvent.change(field, { target: { value: "Deep" } });
    fireEvent.click(screen.getByRole("button", { name: "Anlegen" }));

    await waitFor(() => {
      expect(field.value).toBe("");
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/music/folders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Deep", parentId: A }),
    });
  });

  it("says when it failed, keeping the name", async () => {
    const fetchMock = stubLibraryApi({});
    fetchMock.mockResolvedValueOnce(Response.json({ error: "not-found" }, { status: 404 }));
    render(<NewFolderForm parentId={null} />, { wrapper: queryWrapper });
    const field = screen.getByRole<HTMLInputElement>("textbox", { name: "Neuer Ordner" });

    fireEvent.change(field, { target: { value: "Deep" } });
    fireEvent.click(screen.getByRole("button", { name: "Anlegen" }));

    expect((await screen.findByRole("alert")).textContent).toMatch(/nicht geklappt/);
    expect(field.value).toBe("Deep");
  });
});
