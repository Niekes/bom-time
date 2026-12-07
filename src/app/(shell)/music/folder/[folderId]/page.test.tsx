// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/features/music/utils/test-intl";
import { germanTranslations } from "@/lib/i18n/test-translations";

vi.mock("next-intl/server", () => ({ getTranslations: germanTranslations }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  useRouter: vi.fn<() => object>(),
}));
vi.mock("@/features/music/components/folder-panel", () => ({
  FolderPanel: ({ folderId }: { folderId: string }) => <div data-testid="folder">{folderId}</div>,
}));

const { default: FolderPage } = await import("@/app/(shell)/music/folder/[folderId]/page");

const ID = "00000000-0000-4000-8000-00000000000a";
const params = (folderId: string) => ({ params: Promise.resolve({ folderId }) });

describe("FolderPage", () => {
  it("frames the folder under the Folder title", async () => {
    render(await FolderPage(params(ID)), { wrapper: IntlWrapper });

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Ordner");
    expect(screen.getByTestId("folder").textContent).toBe(ID);
  });

  it("is not found for an id that is no folder id", async () => {
    await expect(FolderPage(params("../x"))).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
