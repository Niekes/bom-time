// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { OfflinePanel } from "@/features/music/components/offline-panel";
import { IntlWrapper } from "@/features/music/utils/test-intl";

const { panel } = vi.hoisted(() => ({ panel: { list: undefined as string | undefined } }));
vi.mock("@/features/music/components/on-device-panel", () => ({
  OnDevicePanel: ({ list }: { list?: string }) => {
    panel.list = list;
    return <div data-testid="on-device" />;
  },
}));

const fetchMock = vi.fn<typeof fetch>();
const replace = vi.fn<(url: string) => void>();
const reload = vi.fn<() => void>();

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("location", { pathname: "/music/library", replace, reload });
  fetchMock.mockRejectedValue(new TypeError("offline"));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  document.body.replaceChildren();
});

const show = async () => {
  const view = render(<OfflinePanel />, { wrapper: IntlWrapper });
  await act(() => vi.advanceTimersByTimeAsync(0));
  return view;
};

describe("OfflinePanel", () => {
  it("lists the Local Copies to play through, and stays while the server is out of reach", async () => {
    await show();

    expect(screen.getByText(/Ohne Netz/)).toBeTruthy();
    expect(screen.getByTestId("on-device")).toBeTruthy();
    expect(panel.list).toBe("LOCAL");
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(replace).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });

  it("goes back to the app at this address once the server answers and nothing plays", async () => {
    await show();

    fetchMock.mockResolvedValue(Response.json({ id: "1" }));
    await act(async () => {
      window.dispatchEvent(new Event("online"));
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(reload).toHaveBeenCalled();
  });

  it("offers the way back instead while a Local Copy plays, to the On Device page from /offline", async () => {
    vi.stubGlobal("location", { pathname: "/offline", replace, reload });
    const video = document.createElement("video");
    Object.defineProperty(video, "paused", { value: false });
    document.body.append(video);
    fetchMock.mockResolvedValue(Response.json({ id: "1" }));
    await show();
    await act(() => vi.advanceTimersByTimeAsync(10_000));

    expect(replace).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
    act(() => {
      screen.getByRole("button", { name: "Wieder online" }).click();
    });
    expect(replace).toHaveBeenCalledWith("/music/library/on-device");
  });
});
