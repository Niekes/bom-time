// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { SkipCategoriesList } from "@/features/profile/components/skip-categories-list";
import { IntlWrapper } from "@/lib/i18n/test-intl";

const fetchMock = vi.fn<typeof fetch>();
const { refresh } = vi.hoisted(() => ({ refresh: vi.fn<() => void>() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.stubGlobal("fetch", fetchMock);

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>
    <IntlWrapper>{children}</IntlWrapper>
  </QueryClientProvider>
);
const box = (name: string) => screen.getByRole<HTMLInputElement>("checkbox", { name });

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("SkipCategoriesList", () => {
  it("shows the user's kinds and saves a change", async () => {
    fetchMock.mockResolvedValue(Response.json({ skipCategories: ["sponsor", "outro"] }));
    render(<SkipCategoriesList initial={["sponsor"]} />, { wrapper });

    expect(box("Sponsor").checked).toBe(true);
    expect(box("Outro").checked).toBe(false);
    fireEvent.click(box("Outro"));

    expect(box("Outro").checked).toBe(true);
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/api/profile/skip-categories", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skipCategories: ["sponsor", "outro"] }),
      });
    });
    // Profile comes from the server: a kept copy of it must not bring the old kinds back
    await waitFor(() => {
      expect(refresh).toHaveBeenCalledOnce();
    });
  });

  it("undoes the change and says so when saving fails", async () => {
    fetchMock.mockResolvedValue(Response.json({}, { status: 500 }));
    render(<SkipCategoriesList initial={["sponsor"]} />, { wrapper });

    fireEvent.click(box("Sponsor"));

    expect((await screen.findByRole("alert")).textContent).toMatch(/nicht gespeichert/);
    expect(box("Sponsor").checked).toBe(true);
    expect(refresh).not.toHaveBeenCalled();
  });
});
