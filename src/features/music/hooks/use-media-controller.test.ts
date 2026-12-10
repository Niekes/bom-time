// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { useMediaController } from "@/features/music/hooks/use-media-controller";

const video = ({ duration = 200, paused = true } = {}) => {
  const element = document.createElement("video");
  Object.defineProperty(element, "duration", { value: duration });
  Object.defineProperty(element, "paused", { value: paused, configurable: true });
  const play = vi.fn<() => Promise<void>>(() => Promise.resolve());
  const pause = vi.fn<() => void>();
  element.play = play;
  element.pause = pause;
  return Object.assign(element, { mocks: { play, pause } });
};

/** Animation frames held back until the test runs them, and a video that has loaded. */
const withFrames = ({ paused = false } = {}) => {
  const frames: FrameRequestCallback[] = [];
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
    frames.push(callback);
    return frames.length;
  });
  const cancel = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => undefined);
  const element = video({ paused });
  Object.defineProperty(element, "readyState", { value: 4 });
  return { frames, cancel, element };
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useMediaController", () => {
  it("is idle without an element", () => {
    const { result } = renderHook(() => useMediaController(null));

    expect(result.current.status).toBe("idle");
    expect(result.current.duration).toBe(0);
  });

  it("does nothing without an element", async () => {
    const { result } = renderHook(() => useMediaController(null));
    const { play, pause, toggle, seek, setVolume, setMuted, setPlaybackRate, setLoop } =
      result.current;

    await play();
    await toggle();
    for (const act of [
      pause,
      () => {
        seek(1);
      },
      () => {
        setVolume(1);
      },
      () => {
        setMuted(true);
      },
    ])
      act();
    setPlaybackRate(2);
    setLoop(true);

    expect(result.current.status).toBe("idle");
  });

  it("seeks freely while the length is unknown, and reports what is buffered", () => {
    const element = video({ duration: Number.NaN });
    Object.defineProperty(element, "buffered", {
      value: { length: 1, end: () => 30 },
    });
    const { result } = renderHook(() => useMediaController(element));

    result.current.seek(90);

    expect(element.currentTime).toBe(90);
    expect(result.current.buffered).toBe(30);
    expect(result.current.duration).toBe(0);
  });
});

describe("useMediaController: events", () => {
  it("reads the element again on its events", () => {
    const element = video();
    const { result } = renderHook(() => useMediaController(element));
    expect(result.current.status).toBe("paused");

    act(() => {
      element.currentTime = 42;
      element.dispatchEvent(new Event("timeupdate"));
    });

    expect(result.current.currentTime).toBe(42);
    expect(result.current.duration).toBe(200);
  });
});

describe("useMediaController: controls", () => {
  it("plays a paused element and pauses a playing one", async () => {
    const paused = video();
    await renderHook(() => useMediaController(paused)).result.current.toggle();
    expect(paused.mocks.play).toHaveBeenCalledOnce();

    const playing = video({ paused: false });
    await renderHook(() => useMediaController(playing)).result.current.toggle();
    expect(playing.mocks.pause).toHaveBeenCalledOnce();
  });

  it("keeps seeking and volume inside the element's range", () => {
    const element = video();
    const { result } = renderHook(() => useMediaController(element));

    result.current.seek(500);
    expect(element.currentTime).toBe(200);
    result.current.seek(-5);
    expect(element.currentTime).toBe(0);
    result.current.setVolume(2);
    expect(element.volume).toBe(1);
  });

  it("stays quiet when the browser refuses to play", async () => {
    const element = video();
    element.play = vi.fn<() => Promise<void>>(() => Promise.reject(new Error("NotAllowedError")));

    await expect(
      renderHook(() => useMediaController(element)).result.current.play(),
    ).resolves.toBeUndefined();
  });

  it("passes mute, speed and loop on to the element", () => {
    const element = video();
    const { result } = renderHook(() => useMediaController(element));

    result.current.setMuted(true);
    result.current.setPlaybackRate(1.5);
    result.current.setLoop(true);
    result.current.pause();

    expect([element.muted, element.playbackRate, element.loop]).toEqual([true, 1.5, true]);
    expect(element.mocks.pause).toHaveBeenCalledOnce();
  });
});

describe("useMediaController: while a video loads", () => {
  it("is loading until the load ends, though the element is paused meanwhile", () => {
    const element = Object.assign(video(), { autoplay: true });
    const { result, rerender } = renderHook(({ loading }) => useMediaController(element, loading), {
      initialProps: { loading: true },
    });
    expect(result.current.status).toBe("loading");

    rerender({ loading: false });
    expect(result.current.status).toBe("paused");
  });

  it("reads the element as usual once the video plays before its load ends", () => {
    const element = Object.assign(video({ paused: false }), { autoplay: true });
    Object.defineProperty(element, "readyState", { value: 4 });

    expect(renderHook(() => useMediaController(element, true)).result.current.status).toBe(
      "playing",
    );
  });

  it("stays paused after the load once paused during it, and starts after it once played again", async () => {
    const element = Object.assign(video(), { autoplay: true });
    const { result } = renderHook(() => useMediaController(element, true));

    await act(() => result.current.toggle());
    expect(element.autoplay).toBe(false);
    expect(result.current.status).toBe("paused");

    await act(() => result.current.toggle());
    expect(element.autoplay).toBe(true);
    expect(result.current.status).toBe("loading");
    // The element still holds the video before: playing it now would play that one
    expect(element.mocks.play).not.toHaveBeenCalled();
  });
});

describe("useMediaController: status and time", () => {
  it("tells loading, ended and failed apart from playing", () => {
    const status = (props: Record<string, unknown>) => {
      const element = video({ paused: false });
      for (const [key, value] of Object.entries(props)) {
        Object.defineProperty(element, key, { value });
      }
      return renderHook(() => useMediaController(element)).result.current.status;
    };

    expect(status({ readyState: 1 })).toBe("loading");
    expect(status({ readyState: 4 })).toBe("playing");
    expect(status({ ended: true })).toBe("ended");
    expect(status({ error: { code: 4 } })).toBe("error");
  });

  it("reports the time on every frame while playing", () => {
    const { frames, cancel, element } = withFrames();
    const { result, unmount } = renderHook(() => useMediaController(element));
    const seen = vi.fn<(time: number) => void>();
    result.current.time.subscribe(seen);

    element.currentTime = 7;
    frames[0]?.(0);
    unmount();

    expect(seen).toHaveBeenCalledWith(7);
    expect(cancel).toHaveBeenCalledWith(2);
  });
});

describe("useMediaController: while the Playing View is closed", () => {
  it("reports no frames while the Playing View is closed, starts once it opens and stops once it closes", () => {
    const { frames, cancel, element } = withFrames();
    const { rerender } = renderHook(({ open }) => useMediaController(element, false, open), {
      initialProps: { open: false },
    });
    expect(frames).toHaveLength(0);

    rerender({ open: true });
    expect(frames).toHaveLength(1);

    rerender({ open: false });
    expect(cancel).toHaveBeenCalledWith(1);
  });

  it("shows where the video is once the Playing View opens, though paused meanwhile", () => {
    const { element } = withFrames({ paused: true });
    const { result, rerender } = renderHook(
      ({ open }) => useMediaController(element, false, open),
      { initialProps: { open: false } },
    );
    const seen = vi.fn<(time: number) => void>();
    result.current.time.subscribe(seen);
    element.currentTime = 42;

    rerender({ open: true });

    expect(seen).toHaveBeenCalledWith(42);
  });
});
