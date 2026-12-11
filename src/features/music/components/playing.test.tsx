// @vitest-environment jsdom
import { act, cleanup, render, renderHook, screen } from "@testing-library/react";
import Link from "next/link";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { PlayingProvider } from "@/features/music/components/playing";
import { usePlaying } from "@/features/music/hooks/use-playing";
import { usePlayingVideo } from "@/features/music/hooks/use-playing-video";
import type { Playing, PlayingData } from "@/features/music/types/playing";

const { fetchPlaying, localPlaying, session } = vi.hoisted(() => ({
  fetchPlaying: vi.fn<(videoId: string, list: string | null) => Promise<PlayingData>>(),
  localPlaying: vi.fn<(videoId: string, list: string | null) => Promise<PlayingData | null>>(() =>
    Promise.resolve(null),
  ),
  session: {
    last: null as {
      videoId: string;
      data: PlayingData | null;
      actions: Playing;
      onSound: (sounding: boolean) => void;
    } | null,
  },
}));
vi.mock("@/features/music/api/saved-progress", () => ({ fetchPlaying }));
vi.mock("@/features/music/api/local-copy-store", () => ({ localPlaying }));
vi.mock("@/features/music/components/playing-session", () => ({
  PlayingSession: (props: NonNullable<typeof session.last>) => {
    session.last = props;
    const { data } = props;
    const label = data?.ok ? data.video.title : "failed";
    return <div data-testid="session">{data ? label : "loading"}</div>;
  },
}));

const playing = (videoId: string): PlayingData =>
  ({ ok: true, video: { videoId, title: videoId }, segments: [], list: null }) as never;

const renderMusic = () =>
  render(
    <PlayingProvider>
      <Link href="/music/watch/aaaaaaaaaaa?list=WL">watch</Link>
      <Link href="/music/watch/aaaaaaaaaaa?list=LOCAL">on device</Link>
      <Link href="/music/channel/UCuAXFkgsw1L7xaCfnd5JJOw">channel</Link>
      <Link href="/music/watch/aaaaaaaaaaa" target="_blank">
        new tab
      </Link>
      <a href="https://example.com/music/watch/aaaaaaaaaaa">elsewhere</a>
      <span>text</span>
    </PlayingProvider>,
  );

const click = (name: string, init: MouseEventInit = {}) => {
  const event = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...init });
  act(() => {
    screen.getByText(name).dispatchEvent(event);
  });
  return event;
};

afterEach(() => {
  cleanup();
  fetchPlaying.mockReset();
  session.last = null;
});

describe("PlayingProvider: Offline", () => {
  it("plays the video's Local Copy when the server is out of reach, and says when there is none", async () => {
    fetchPlaying.mockRejectedValue(new TypeError("offline"));
    localPlaying.mockResolvedValueOnce(playing("aaaaaaaaaaa"));
    renderMusic();

    click("watch");
    expect(await screen.findByText("aaaaaaaaaaa")).toBeTruthy();
    expect(localPlaying).toHaveBeenCalledWith("aaaaaaaaaaa", "WL");

    click("watch");
    expect(await screen.findByText("failed")).toBeTruthy();
  });

  it("plays the phone's own list without asking the server", async () => {
    localPlaying.mockResolvedValueOnce(playing("aaaaaaaaaaa"));
    renderMusic();

    click("on device");

    expect(await screen.findByText("aaaaaaaaaaa")).toBeTruthy();
    expect(localPlaying).toHaveBeenCalledWith("aaaaaaaaaaa", "LOCAL");
    expect(fetchPlaying).not.toHaveBeenCalled();
  });
});

describe("PlayingProvider", () => {
  it("plays a tapped video link in place, without leaving the page", async () => {
    fetchPlaying.mockResolvedValue(playing("aaaaaaaaaaa"));
    renderMusic();

    const event = click("watch");

    expect(event.defaultPrevented).toBe(true);
    expect(fetchPlaying).toHaveBeenCalledWith("aaaaaaaaaaa", "WL");
    expect(await screen.findByText("aaaaaaaaaaa")).toBeTruthy();
  });

  it("starts the session on the tap, before the video's details arrive", () => {
    fetchPlaying.mockReturnValue(new Promise(() => undefined));
    renderMusic();

    click("watch");

    expect(screen.getByTestId("session").textContent).toBe("loading");
    expect(session.last?.videoId).toBe("aaaaaaaaaaa");
  });

  it.each([
    { metaKey: true },
    { ctrlKey: true },
    { shiftKey: true },
    { altKey: true },
    { button: 1 },
  ])("leaves a link opened in a new tab or window to the browser (%o)", (init) => {
    renderMusic();

    expect(click("watch", init).defaultPrevented).toBe(false);
    expect(fetchPlaying).not.toHaveBeenCalled();
  });

  it("leaves other clicks alone: a new-tab link, another site, plain text", () => {
    renderMusic();

    expect(click("new tab").defaultPrevented).toBe(false);
    expect(click("elsewhere").defaultPrevented).toBe(false);
    expect(click("text").defaultPrevented).toBe(false);
    act(() => {
      document.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(fetchPlaying).not.toHaveBeenCalled();
  });

  it("opens the full view when asked to, with the video's list", async () => {
    fetchPlaying.mockResolvedValue({ ...playing("aaaaaaaaaaa"), list: { id: "WL" } } as never);
    const { result } = renderHook(usePlaying, { wrapper: PlayingProvider });

    act(() => {
      result.current.play("aaaaaaaaaaa", "WL", true);
    });

    expect(result.current.open).toBe(true);
    expect(await screen.findByTestId("session")).toBeTruthy();
  });
});

describe("PlayingProvider: loading", () => {
  it("plays only the last video asked for, whichever answer comes first", async () => {
    let answerFirst: (data: PlayingData) => void = () => undefined;
    fetchPlaying
      .mockReturnValueOnce(
        new Promise((resolve) => {
          answerFirst = resolve;
        }),
      )
      .mockResolvedValueOnce(playing("bbbbbbbbbbb"));
    const { result } = renderHook(usePlaying, { wrapper: PlayingProvider });

    act(() => {
      result.current.play("aaaaaaaaaaa", null);
      result.current.play("bbbbbbbbbbb", null);
    });
    expect(await screen.findByText("bbbbbbbbbbb")).toBeTruthy();
    await act(async () => {
      answerFirst(playing("aaaaaaaaaaa"));
      await Promise.resolve();
    });

    expect(screen.getByTestId("session").textContent).toBe("bbbbbbbbbbb");
  });

  it("explains a video it cannot load, and closes the full view on any other link", async () => {
    fetchPlaying.mockRejectedValue(new Error("offline"));
    renderMusic();

    click("watch");
    expect(await screen.findByText("failed")).toBeTruthy();
    expect(session.last?.data).toMatchObject({ ok: false, reason: "upstream" });

    act(() => {
      session.last?.actions.setOpen(true);
    });
    expect(session.last?.actions.open).toBe(true);
    click("channel");
    expect(session.last?.actions.open).toBe(false);
  });
});

describe("PlayingProvider: stopping", () => {
  it("stops, ignoring an answer still on its way", async () => {
    fetchPlaying.mockResolvedValueOnce(playing("aaaaaaaaaaa"));
    const { result } = renderHook(usePlaying, { wrapper: PlayingProvider });
    act(() => {
      result.current.play("aaaaaaaaaaa", null, true);
    });
    await screen.findByTestId("session");

    let answer: (data: PlayingData) => void = () => undefined;
    fetchPlaying.mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    act(() => {
      result.current.play("bbbbbbbbbbb", null);
      result.current.stop();
    });
    await act(async () => {
      answer(playing("bbbbbbbbbbb"));
      await Promise.resolve();
    });

    expect(screen.queryByTestId("session")).toBeNull();
    expect(result.current.open).toBe(false);
  });
});

describe("usePlaying", () => {
  it("is only available inside its provider", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    expect(() => renderHook(usePlaying)).toThrow(/PlayingProvider/);
  });
});

describe("usePlayingVideo", () => {
  it("tells lists which video is Playing and whether its sound plays", async () => {
    fetchPlaying.mockResolvedValueOnce(playing("aaaaaaaaaaa"));
    const { result } = renderHook(() => ({ actions: usePlaying(), now: usePlayingVideo() }), {
      wrapper: PlayingProvider,
    });
    expect(result.current.now).toEqual({ videoId: null, sounding: false });

    act(() => {
      result.current.actions.play("aaaaaaaaaaa", null);
    });
    await screen.findByText("aaaaaaaaaaa");
    expect(result.current.now).toEqual({ videoId: "aaaaaaaaaaa", sounding: false });

    act(() => {
      session.last?.onSound(true);
    });
    expect(result.current.now.sounding).toBe(true);

    act(() => {
      result.current.actions.stop();
    });
    expect(result.current.now).toEqual({ videoId: null, sounding: false });
  });

  it("says nothing plays outside the provider", () => {
    expect(renderHook(usePlayingVideo).result.current).toEqual({ videoId: null, sounding: false });
  });
});

describe("PlayingProvider: sessions", () => {
  it("plays the next video of a list in the same session, and a new list in a new one", async () => {
    const inList = (videoId: string, id: string) =>
      ({ ...playing(videoId), list: { id } }) as never;
    fetchPlaying
      .mockResolvedValueOnce(inList("aaaaaaaaaaa", "WL"))
      .mockResolvedValueOnce(inList("bbbbbbbbbbb", "WL"))
      .mockResolvedValueOnce(inList("ccccccccccc", "PL1"));
    const { result } = renderHook(usePlaying, { wrapper: PlayingProvider });
    act(() => {
      result.current.play("aaaaaaaaaaa", "WL");
    });
    const first = await screen.findByText("aaaaaaaaaaa");

    act(() => {
      result.current.play("bbbbbbbbbbb", "WL");
    });

    // The same element, so iOS keeps the <video> that already played
    expect(await screen.findByText("bbbbbbbbbbb")).toBe(first);
    act(() => {
      result.current.play("ccccccccccc", "PL1");
    });
    expect(await screen.findByText("ccccccccccc")).not.toBe(first);
  });
});
