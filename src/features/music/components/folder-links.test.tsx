// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { FolderLinks } from "@/features/music/components/folder-links";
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

describe("FolderLinks", () => {
  it("links the folders at one level only", async () => {
    stubLibraryApi({ "/api/music/folders": FOLDERS });
    render(<FolderLinks parentId={null} />, { wrapper: queryWrapper });

    const links = await screen.findAllByRole("link");
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Chill", `/music/folder/${A}`],
      ["Party", `/music/folder/${C}`],
    ]);
    cleanup();

    render(<FolderLinks parentId={A} />, { wrapper: queryWrapper });
    expect((await screen.findByRole("link")).getAttribute("href")).toBe(`/music/folder/${B}`);
  });

  it("shows nothing where there are no folders", async () => {
    stubLibraryApi({ "/api/music/folders": FOLDERS });
    const { container } = render(<FolderLinks parentId={C} />, { wrapper: queryWrapper });

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(container.textContent).toBe("");
  });
});
