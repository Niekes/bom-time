// @vitest-environment jsdom
import { act, fireEvent, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { useUpdate } from "./use-update";

const MINUTE = 60 * 1000;
const fetchMock = vi.fn<typeof fetch>();
const reload = vi.spyOn(history, "go").mockImplementation(() => undefined);

// The server runs `deployed`; this page was built as "old"
const serve = (deployed: string) => fetchMock.mockResolvedValue(Response.json({ id: deployed }));
const start = async ({ withInput = false } = {}) => {
  const hook = renderHook(() => useUpdate("old"));
  if (withInput) fireEvent.pointerDown(window);
  await act(() => vi.advanceTimersByTimeAsync(0));
  return hook;
};
const setHidden = (hidden: boolean) => {
  Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
  fireEvent(document, new Event("visibilitychange"));
};
const playVideo = () => {
  const video = document.createElement("video");
  const setPaused = (paused: boolean) =>
    Object.defineProperty(video, "paused", { configurable: true, value: paused });
  setPaused(false);
  document.body.append(video);
  return { pause: () => setPaused(true) };
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("NODE_ENV", "production");
  Object.defineProperty(document, "hidden", { configurable: true, value: false });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  document.body.replaceChildren();
});

describe("useUpdate: when to reload", () => {
  it("does nothing while the server runs this build", async () => {
    serve("old");
    const { result } = await start();

    expect(fetchMock).toHaveBeenCalledWith("/api/version", { cache: "no-store" });
    expect(result.current).toBeNull();
    expect(reload).not.toHaveBeenCalled();
  });

  it("reloads at once when an Update arrives before any input", async () => {
    serve("new");
    await start();

    expect(reload).toHaveBeenCalledWith(0);
  });

  it("offers the Update while the user is busy, and reloads after a minute without input", async () => {
    serve("new");
    const { result } = await start({ withInput: true });

    expect(reload).not.toHaveBeenCalled();
    act(() => result.current?.());
    expect(reload).toHaveBeenCalledTimes(1);

    reload.mockClear();
    await act(() => vi.advanceTimersByTimeAsync(MINUTE));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("never reloads under a playing video, not even hidden (picture-in-picture), until it stops", async () => {
    const video = playVideo();
    serve("new");
    const { result } = await start();
    act(() => {
      setHidden(true);
    });
    await act(() => vi.advanceTimersByTimeAsync(5 * MINUTE));

    expect(result.current).not.toBeNull();
    expect(reload).not.toHaveBeenCalled();

    video.pause();
    await act(() => vi.advanceTimersByTimeAsync(MINUTE));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("counts scrolling with the wheel as input", async () => {
    serve("new");
    const { result } = renderHook(() => useUpdate("old"));
    fireEvent.wheel(window);
    await act(() => vi.advanceTimersByTimeAsync(0));

    expect(result.current).not.toBeNull();
    expect(reload).not.toHaveBeenCalled();
  });
});

describe("useUpdate: when to look", () => {
  it("looks again when the app comes back to the foreground", async () => {
    serve("old");
    await start();
    serve("new");
    act(() => {
      setHidden(false);
    });
    await act(() => vi.advanceTimersByTimeAsync(0));

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("shrugs off a failed check and finds the Update when the network comes back", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    const { result } = await start();
    expect(result.current).toBeNull();

    serve("new");
    fireEvent(window, new Event("online"));
    await act(() => vi.advanceTimersByTimeAsync(0));

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("stays off outside production builds", async () => {
    vi.stubEnv("NODE_ENV", "development");
    serve("new");
    await start();

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
