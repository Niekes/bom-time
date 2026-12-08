// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { de } from "@/lib/i18n/messages/de";

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);

const { BuildInfo } = await import("./build-info");

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <NextIntlClientProvider locale="de" messages={de}>
      {children}
    </NextIntlClientProvider>
  </QueryClientProvider>
);

const workerAt = (scriptURL: string | undefined) => {
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { controller: scriptURL ? { scriptURL } : null },
  });
};

// The row a label sits in, as its whole text: the label, then its Build
const row = (label: string) => screen.getByText(label).closest("li")?.textContent;

afterEach(() => {
  vi.clearAllMocks();
});

describe("BuildInfo", () => {
  it("shows the Build of the page, the server and the service worker", async () => {
    fetchMock.mockResolvedValue(Response.json({ id: "bbbbbbb-1765000000" }));
    workerAt("https://bomtime.example/sw?build=ccccccc-1765000000");

    render(<BuildInfo page="aaaaaaa-1765000000" />, { wrapper });

    expect(await screen.findByText(/^bbbbbbb · .+$/)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Version" })).toBeTruthy();
    // The time is the phone's, so only its place in the row is checked
    expect(row("Seite")).toMatch(/^Seiteaaaaaaa · .+$/);
    expect(row("Server")).toMatch(/^Serverbbbbbbb · .+$/);
    expect(row("Service Worker")).toMatch(/^Service Workerccccccc · .+$/);
    expect(fetchMock).toHaveBeenCalledWith("/api/version", { cache: "no-store" });
  });

  it("shows a dash where there is no Build", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));
    workerAt(undefined);

    render(<BuildInfo page="aaaaaaa-1765000000" />, { wrapper });

    // The page's Build shows only after mount, so the dashes below are no longer placeholders
    expect(await screen.findByText(/^aaaaaaa · .+$/)).toBeTruthy();
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });
    expect(row("Server")).toBe("Server—");
    expect(row("Service Worker")).toBe("Service Worker—");
  });

  it("shows a Build from before commits were in its ID as it is, and no worker without support", async () => {
    fetchMock.mockResolvedValue(Response.json({ id: "1765000000" }));
    Reflect.deleteProperty(navigator, "serviceWorker");

    render(<BuildInfo page="1765000000" />, { wrapper });

    await vi.waitFor(() => {
      expect(row("Server")).toBe("Server1765000000");
    });
    expect(row("Seite")).toBe("Seite1765000000");
    expect(row("Service Worker")).toBe("Service Worker—");
  });
});
