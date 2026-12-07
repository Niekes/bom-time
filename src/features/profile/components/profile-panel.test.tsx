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

const radio = (name: string) => screen.getByRole<HTMLInputElement>("radio", { name });

beforeEach(() => {
  vi.clearAllMocks();
});

describe("ProfilePanel Language", () => {
  it("marks the current language", () => {
    render(<ProfilePanel theme="system" />, { wrapper });

    expect(screen.getByRole("group", { name: "Sprache" })).toBeTruthy();
    expect(radio("Deutsch").checked).toBe(true);
    expect(radio("Português").checked).toBe(false);
    expect(screen.getByText("Português").lang).toBe("pt-BR");
  });

  it("saves the chosen language and re-renders the page in it", async () => {
    fetchMock.mockResolvedValue(Response.json({ locale: "pt-BR" }));
    render(<ProfilePanel theme="system" />, { wrapper });

    fireEvent.click(radio("Português"));

    await waitFor(() => {
      expect(refresh).toHaveBeenCalledOnce();
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/profile/locale",
      expect.objectContaining({ method: "PUT", body: JSON.stringify({ locale: "pt-BR" }) }),
    );
  });

  it("says so when saving fails", async () => {
    fetchMock.mockResolvedValue(Response.json({ error: "Invalid input" }, { status: 400 }));
    render(<ProfilePanel theme="system" />, { wrapper });

    fireEvent.click(radio("Português"));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Die Sprache konnte nicht gespeichert werden.",
    );
    expect(refresh).not.toHaveBeenCalled();
    expect(radio("Deutsch").checked).toBe(true);
  });
});

describe("ProfilePanel Language while saving", () => {
  it("takes no second tap until the first is saved", async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    render(<ProfilePanel theme="system" />, { wrapper });

    fireEvent.click(radio("Português"));
    fireEvent.click(radio("Deutsch"));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledOnce();
    });
    expect(radio("Português").checked).toBe(true);
  });
});

describe("ProfilePanel Theme", () => {
  it("shows the user's Theme, saves a tap and re-renders the page in it", async () => {
    fetchMock.mockResolvedValue(Response.json({ theme: "dark" }));
    render(<ProfilePanel theme="system" />, { wrapper });

    expect(screen.getByRole("group", { name: "Darstellung" })).toBeTruthy();
    expect(radio("System").checked).toBe(true);
    fireEvent.click(radio("Dunkel"));

    expect(radio("Dunkel").checked).toBe(true);
    await waitFor(() => {
      expect(refresh).toHaveBeenCalled();
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/profile/theme", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ theme: "dark" }),
    });
  });

  it("goes back to the saved Theme and says so when saving fails", async () => {
    fetchMock.mockResolvedValue(Response.json({}, { status: 500 }));
    render(<ProfilePanel theme="light" />, { wrapper });

    fireEvent.click(radio("Dunkel"));

    expect((await screen.findByRole("alert")).textContent).toMatch(/Darstellung/);
    expect(radio("Hell").checked).toBe(true);
  });
});
