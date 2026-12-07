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

afterEach(() => {
  vi.clearAllMocks();
});

describe("BuildInfo", () => {
  it("shows the Build of the page, the server and the service worker", async () => {
    fetchMock.mockResolvedValue(Response.json({ id: "bbbbbbb-1765000000" }));
    workerAt("https://bomtime.example/sw?build=ccccccc-1765000000");

    render(<BuildInfo page="aaaaaaa-1765000000" />, { wrapper });

    // The time is the phone's, so only its place in the line is checked
    expect(
      await screen.findByText(
        /^Version · Seite aaaaaaa · .+ · Server bbbbbbb · .+ · Service Worker ccccccc · .+$/,
      ),
    ).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("/api/version", { cache: "no-store" });
  });

  it("shows a dash where there is no Build", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));
    workerAt(undefined);

    render(<BuildInfo page={undefined} />, { wrapper });

    expect(await screen.findByText("Version · Seite — · Server — · Service Worker —")).toBeTruthy();
  });

  it("shows a Build from before commits were in its ID as it is, and no worker without support", async () => {
    fetchMock.mockResolvedValue(Response.json({ id: "1765000000" }));
    Reflect.deleteProperty(navigator, "serviceWorker");

    render(<BuildInfo page="1765000000" />, { wrapper });

    expect(
      await screen.findByText("Version · Seite 1765000000 · Server 1765000000 · Service Worker —"),
    ).toBeTruthy();
  });
});
