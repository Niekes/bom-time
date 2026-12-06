// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { OfflineSupport } from "@/features/music/components/offline-support";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const { sendKeptProgress } = vi.hoisted(() => ({
  sendKeptProgress: vi.fn<() => Promise<void>>(() => Promise.resolve()),
}));
vi.mock("@/features/music/api/kept-progress", () => ({ sendKeptProgress }));

const register = vi.fn<(url: string) => Promise<unknown>>(() => Promise.resolve({}));
const add = vi.fn<(url: string) => Promise<void>>(() => Promise.resolve());
const open = vi.fn<(name: string) => Promise<{ add: typeof add }>>(() => Promise.resolve({ add }));
vi.stubGlobal("caches", { open });
const setOnline = (online: boolean) => {
  Object.defineProperty(navigator, "onLine", { configurable: true, value: online });
};

beforeEach(() => {
  Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: { register } });
  setOnline(true);
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

const show = (build?: string) => render(<OfflineSupport build={build} />, { wrapper: IntlWrapper });

describe("OfflineSupport", () => {
  it("registers this build's worker in production, and caches the offline page anew once per Language, trying again after a failure", async () => {
    vi.stubEnv("NODE_ENV", "production");
    add.mockRejectedValueOnce(new TypeError("offline"));
    show("123");

    expect(register).toHaveBeenCalledWith("/sw?build=123");
    await vi.waitFor(() => {
      expect(add).toHaveBeenCalledWith("/offline");
    });
    expect(open).toHaveBeenCalledWith("offline-123");
    cleanup();
    show("123");
    await vi.waitFor(() => {
      expect(add).toHaveBeenCalledTimes(2);
    });
    cleanup();
    show("123");
    await act(() => Promise.resolve());
    expect(add).toHaveBeenCalledTimes(2);
  });
});

describe("OfflineSupport: failures", () => {
  it("logs a service worker the browser refuses, and sends nothing without the app's storage", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    register.mockRejectedValueOnce(new Error("refused"));
    sendKeptProgress.mockRejectedValueOnce(new TypeError("no storage"));
    show("123");

    await vi.waitFor(() => {
      expect(error).toHaveBeenCalledWith("Service worker not registered", expect.any(Error));
    });
    error.mockRestore();
  });
});

describe("OfflineSupport: elsewhere", () => {
  it("registers nothing in development or without a build", () => {
    show("123");
    vi.stubEnv("NODE_ENV", "production");
    show();

    expect(register).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  });

  it("sends Progress kept Offline when the page opens and when the network comes back", () => {
    show();
    expect(sendKeptProgress).toHaveBeenCalledOnce();

    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(sendKeptProgress).toHaveBeenCalledTimes(2);
  });
});

describe("OfflineSupport: the Offline bar", () => {
  it("shows a bar with the way to the Local Copies while the network is gone", () => {
    show();
    expect(screen.queryByRole("status")).toBeNull();

    act(() => {
      setOnline(false);
      window.dispatchEvent(new Event("offline"));
    });

    expect(screen.getByRole("status").textContent).toContain("Offline");
    expect(screen.getByRole("link").getAttribute("href")).toBe("/offline");
  });
});
