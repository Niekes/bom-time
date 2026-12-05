// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { IntlWrapper } from "@/lib/i18n/test-intl";

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn<() => void>() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);

const { ProfilePanel } = await import("./profile-panel");

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>
    <IntlWrapper>{children}</IntlWrapper>
  </QueryClientProvider>
);

const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });

beforeEach(() => {
  vi.clearAllMocks();
});

describe("ProfilePanel", () => {
  it("marks the current language", () => {
    render(<ProfilePanel />, { wrapper });

    expect(screen.getByRole("group", { name: "Sprache" })).toBeTruthy();
    expect(button("Deutsch").getAttribute("aria-pressed")).toBe("true");
    expect(button("Português").getAttribute("aria-pressed")).toBe("false");
    expect(button("Português").lang).toBe("pt-PT");
  });

  it("saves the chosen language and re-renders the page in it", async () => {
    fetchMock.mockResolvedValue(Response.json({ locale: "pt-PT" }));
    render(<ProfilePanel />, { wrapper });

    fireEvent.click(button("Português"));

    await waitFor(() => {
      expect(refresh).toHaveBeenCalledOnce();
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/profile/locale",
      expect.objectContaining({ method: "PUT", body: JSON.stringify({ locale: "pt-PT" }) }),
    );
  });

  it("says so when saving fails", async () => {
    fetchMock.mockResolvedValue(Response.json({ error: "Invalid input" }, { status: 400 }));
    render(<ProfilePanel />, { wrapper });

    fireEvent.click(button("Português"));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Die Sprache konnte nicht gespeichert werden.",
    );
    expect(refresh).not.toHaveBeenCalled();
  });
});
