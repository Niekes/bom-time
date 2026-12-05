// @vitest-environment jsdom
import { act, cleanup, render, renderHook, screen } from "@testing-library/react";
import Link from "next/link";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { NowPlayingProvider, useNowPlaying } from "@/features/music/components/now-playing";
import type { NowPlaying, NowPlayingData } from "@/features/music/types/now-playing";

const { fetchNowPlaying, session } = vi.hoisted(() => ({
  fetchNowPlaying: vi.fn<(videoId: string, list: string | null) => Promise<NowPlayingData>>(),
  session: { last: null as { data: NowPlayingData; nowPlaying: NowPlaying } | null },
}));
vi.mock("@/features/music/api/saved-progress", () => ({ fetchNowPlaying }));
vi.mock("@/features/music/components/now-playing-session", () => ({
  NowPlayingSession: (props: { data: NowPlayingData; nowPlaying: NowPlaying }) => {
    session.last = props;
    return <div data-testid="session">{props.data.ok ? props.data.video.title : "failed"}</div>;
  },
}));

const playing = (videoId: string): NowPlayingData =>
  ({ ok: true, video: { videoId, title: videoId }, segments: [], list: null }) as never;

const renderMusic = () =>
  render(
    <NowPlayingProvider>
      <Link href="/music/watch/aaaaaaaaaaa?list=WL">watch</Link>
      <Link href="/music/channel/UCuAXFkgsw1L7xaCfnd5JJOw">channel</Link>
      <Link href="/music/watch/aaaaaaaaaaa" target="_blank">
        new tab
      </Link>
      <a href="https://example.com/music/watch/aaaaaaaaaaa">elsewhere</a>
      <span>text</span>
    </NowPlayingProvider>,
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
  fetchNowPlaying.mockReset();
  session.last = null;
});

describe("NowPlayingProvider", () => {
  it("plays a tapped video link in place, without leaving the page", async () => {
    fetchNowPlaying.mockResolvedValue(playing("aaaaaaaaaaa"));
    renderMusic();

    const event = click("watch");

    expect(event.defaultPrevented).toBe(true);
    expect(fetchNowPlaying).toHaveBeenCalledWith("aaaaaaaaaaa", "WL");
    expect((await screen.findByTestId("session")).textContent).toBe("aaaaaaaaaaa");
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
    expect(fetchNowPlaying).not.toHaveBeenCalled();
  });

  it("leaves other clicks alone: a new-tab link, another site, plain text", () => {
    renderMusic();

    expect(click("new tab").defaultPrevented).toBe(false);
    expect(click("elsewhere").defaultPrevented).toBe(false);
    expect(click("text").defaultPrevented).toBe(false);
    act(() => {
      document.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(fetchNowPlaying).not.toHaveBeenCalled();
  });

  it("opens the full view when asked to, with the video's list", async () => {
    fetchNowPlaying.mockResolvedValue({ ...playing("aaaaaaaaaaa"), list: { id: "WL" } } as never);
    const { result } = renderHook(useNowPlaying, { wrapper: NowPlayingProvider });

    act(() => {
      result.current.play("aaaaaaaaaaa", "WL", true);
    });

    expect(result.current.open).toBe(true);
    expect(await screen.findByTestId("session")).toBeTruthy();
  });
});

describe("NowPlayingProvider: loading", () => {
  it("plays only the last video asked for, whichever answer comes first", async () => {
    let answerFirst: (data: NowPlayingData) => void = () => undefined;
    fetchNowPlaying
      .mockReturnValueOnce(
        new Promise((resolve) => {
          answerFirst = resolve;
        }),
      )
      .mockResolvedValueOnce(playing("bbbbbbbbbbb"));
    const { result } = renderHook(useNowPlaying, { wrapper: NowPlayingProvider });

    act(() => {
      result.current.play("aaaaaaaaaaa", null);
      result.current.play("bbbbbbbbbbb", null);
    });
    expect((await screen.findByTestId("session")).textContent).toBe("bbbbbbbbbbb");
    await act(async () => {
      answerFirst(playing("aaaaaaaaaaa"));
      await Promise.resolve();
    });

    expect(screen.getByTestId("session").textContent).toBe("bbbbbbbbbbb");
  });

  it("explains a video it cannot load, and closes the full view on any other link", async () => {
    fetchNowPlaying.mockRejectedValue(new Error("offline"));
    renderMusic();

    click("watch");
    expect((await screen.findByTestId("session")).textContent).toBe("failed");
    expect(session.last?.data).toMatchObject({ ok: false, reason: "upstream" });

    act(() => {
      session.last?.nowPlaying.setOpen(true);
    });
    expect(session.last?.nowPlaying.open).toBe(true);
    click("channel");
    expect(session.last?.nowPlaying.open).toBe(false);
  });

  it("is only available inside Music", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    expect(() => renderHook(useNowPlaying)).toThrow(/NowPlayingProvider/);
  });
});
