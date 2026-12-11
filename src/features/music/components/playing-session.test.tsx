// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { PlayingSession } from "@/features/music/components/playing-session";
import type { PlayingData } from "@/features/music/types/playing";
import type { PlaybackList } from "@/features/music/types/playlist";
import type { Video } from "@/features/music/types/video";
import { IntlWrapper } from "@/features/music/utils/test-intl";
import { stubDialog } from "@/features/music/utils/test-overlays";

const { player } = vi.hoisted(() => ({
  player: {
    onSkip: undefined as ((step: 1 | -1) => boolean) | undefined,
    element: null as HTMLVideoElement | null,
    shown: null as { videoId: string; video: unknown } | null,
    nextVideoId: undefined as string | null | undefined,
  },
}));
stubDialog();

vi.mock("@/features/music/components/music-player", async () => {
  const { useEffect } = await import("react");
  return {
    MusicPlayer: ({
      videoId,
      video,
      onSkip,
      onElement,
      nextVideoId,
    }: {
      videoId: string;
      video: unknown;
      nextVideoId: string | null;
      onSkip?: (step: 1 | -1) => boolean;
      onElement: (element: HTMLVideoElement | null) => void;
    }) => {
      player.onSkip = onSkip;
      player.nextVideoId = nextVideoId;
      player.shown = { videoId, video };
      useEffect(() => {
        onElement(player.element);
      }, [onElement]);
      return null;
    },
  };
});
// What usePlayingVideo tells the lists: the video of the session rendered
const { now } = vi.hoisted(() => ({ now: { videoId: null as string | null, sounding: false } }));
vi.mock("@/features/music/hooks/use-playing-video", () => ({ usePlayingVideo: () => now }));
vi.mock("@/features/music/components/save-video-button", () => ({
  SaveVideoButton: () => <button type="button">Herz</button>,
}));

const VIDEO = {
  videoId: "b",
  title: "Never Gonna Give You Up",
  author: "Rick Astley",
  authorId: "UCuAXFkgsw1L7xaCfnd5JJOw",
  authorThumbnail: null,
  lengthSeconds: 212,
  published: 1256342400,
  viewCount: 1,
} satisfies Video;
const playlist = (id: string): PlaybackList => ({
  id,
  title: "Fado",
  shuffles: true,
  videos: ["a", "b", "c", "d"].map((videoId) => ({
    videoId,
    title: videoId,
    author: "Mariza",
    lengthSeconds: 60,
  })),
});
const WL: PlaybackList = {
  id: "WL",
  title: null,
  shuffles: false,
  videos: ["a", "b", "c"].map((videoId) => ({
    videoId,
    title: videoId,
    author: "Mariza",
    lengthSeconds: 60,
  })),
};

const play = vi.fn<(videoId: string, list: string | null) => void>();
const setOpen = vi.fn<(open: boolean) => void>();
const stop = vi.fn<() => void>();
const onSound = vi.fn<(sounding: boolean) => void>();
// Plays the data's video, or `videoId` while that one's details load (data the video before's)
const session = (data: PlayingData, open = false, videoId?: string) => {
  now.videoId = videoId ?? (data.ok ? data.video.videoId : data.videoId);
  return render(
    <PlayingSession
      videoId={now.videoId}
      data={data}
      onSound={onSound}
      actions={{ play, stop, open, setOpen }}
    />,
    {
      wrapper: IntlWrapper,
    },
  );
};

afterEach(() => {
  cleanup();
  play.mockClear();
  setOpen.mockClear();
  player.onSkip = undefined;
  player.element = null;
  player.shown = null;
  vi.restoreAllMocks();
});

describe("PlayingSession", () => {
  it("shows the video in the mini bar, which opens the full view", () => {
    session({ ok: true, video: VIDEO, segments: [], list: null });

    const bar = screen.getByRole("group", { name: "Läuft gerade" });
    expect(bar.textContent).toContain("Never Gonna Give You Up");
    expect(bar.textContent).toContain("Rick Astley");
    fireEvent.click(screen.getByRole("button", { name: /Never Gonna Give You Up/ }));
    expect(setOpen).toHaveBeenCalledWith(true);
  });

  it("plays a video alone: no next, and nothing after it ends", () => {
    session({ ok: true, video: VIDEO, segments: [], list: null });

    expect(player.onSkip).toBeUndefined();
    expect(player.nextVideoId).toBeNull();
    const next = screen.getAllByRole<HTMLButtonElement>("button", { name: "Nächstes Video" });
    expect(next.every((button) => button.disabled)).toBe(true);
  });

  it("goes through its list: next in the mini bar, and Autoplay when a video ends", () => {
    session({ ok: true, video: VIDEO, segments: [], list: WL });
    // The player loads ahead the video next goes to
    expect(player.nextVideoId).toBe("c");

    // Closed, the full view is hidden: the only next button left is the mini bar's
    fireEvent.click(screen.getByRole("button", { name: "Nächstes Video" }));
    expect(play).toHaveBeenLastCalledWith("c", "WL");
    expect(player.onSkip?.(-1)).toBe(true);
    expect(play).toHaveBeenLastCalledWith("a", "WL");
    // The full view lists the videos with the one playing marked
    const current = screen.getByRole("listitem", { current: true, hidden: true });
    expect(within(current).getByRole("link", { hidden: true }).getAttribute("href")).toBe(
      "/music/watch/b?list=WL",
    );
  });

  it("stops after the last video of its list", () => {
    session({ ok: true, video: { ...VIDEO, videoId: "c" }, segments: [], list: WL });

    expect(player.onSkip?.(1)).toBe(false);
    expect(play).not.toHaveBeenCalled();
  });
});

// Whether the first element comes before the second in the page
const isBefore = (first: Element, second: Element) =>
  Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
// What stands between the player and the list named so; null when nothing does
const between = (name: string) => {
  const list = screen.getByRole("heading", { name, hidden: true }).closest("section");
  const before = list?.previousElementSibling ?? null;
  return before?.getAttribute("data-slot") === "audio-player" ? null : before;
};

describe("PlayingSession: Playlist Search", () => {
  it("starts one with the video's title", () => {
    session({ ok: true, video: VIDEO, segments: [], list: null });

    const link = screen.getByRole("link", { name: "Playlists mit diesem Video", hidden: true });
    expect(link.getAttribute("href")).toBe(
      "/music/search?search=Never+Gonna+Give+You+Up&type=playlist",
    );
  });

  it("stands above the list the video plays from", () => {
    session({ ok: true, video: VIDEO, segments: [], list: WL });

    const link = screen.getByRole("link", { name: "Playlists mit diesem Video", hidden: true });
    const first = screen.getAllByRole("listitem", { hidden: true })[0] as Element;
    expect(isBefore(link, first)).toBe(true);
  });

  it("holds its place above the list while the next video's details load", () => {
    session({ ok: true, video: VIDEO, segments: [], list: WL }, true, "c");

    expect(screen.queryByRole("link", { name: /Playlists/, hidden: true })).toBeNull();
    expect(between("Favoriten")?.firstElementChild?.getAttribute("data-slot")).toBe("skeleton");
  });

  it("is not there, nor its place, for a Local Copy, also while the next one loads", () => {
    const local = { ...WL, id: "LOCAL" };
    session({ ok: true, local: true, video: VIDEO, segments: [], list: local }, true, "c");

    expect(screen.queryByRole("link", { name: /Playlists/, hidden: true })).toBeNull();
    expect(between("Auf dem Gerät")).toBeNull();
  });
});

describe("PlayingSession: videos that cannot play", () => {
  it("goes on once to the next video in place of one YouTube refuses", () => {
    const { rerender } = session({ ok: false, reason: "unavailable", videoId: "b", list: WL });
    rerender(
      <PlayingSession
        videoId="b"
        data={{ ok: false, reason: "unavailable", videoId: "b", list: WL }}
        onSound={onSound}
        actions={{ play, stop, open: false, setOpen }}
      />,
    );

    expect(play).toHaveBeenCalledOnce();
    expect(play).toHaveBeenCalledWith("c", "WL");
  });

  it("goes on past a second refused video, as the session stays for the list", () => {
    const { rerender } = session({ ok: false, reason: "unavailable", videoId: "a", list: WL });
    rerender(
      <PlayingSession
        videoId="b"
        data={{ ok: false, reason: "unavailable", videoId: "b", list: WL }}
        onSound={onSound}
        actions={{ play, stop, open: false, setOpen }}
      />,
    );

    expect(play.mock.calls).toEqual([
      ["b", "WL"],
      ["c", "WL"],
    ]);
  });

  it("goes on past a video YouTube refuses for a while, and says it is only for now", () => {
    session({ ok: false, reason: "blocked", videoId: "b", list: WL }, true);

    expect(play).toHaveBeenCalledWith("c", "WL");
    expect(screen.getByRole("alert").textContent).toMatch(/gerade nicht frei/);
  });

  it("stays on a video when Invidious is down, as every next one would fail too", () => {
    session({ ok: false, reason: "upstream", videoId: "b", list: WL }, true);

    expect(play).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toMatch(/nicht erreichbar/);
  });
});

const loading = (videoId: string, data: PlayingData | null) =>
  render(
    <PlayingSession
      videoId={videoId}
      data={data}
      onSound={onSound}
      actions={{ play, stop, open: false, setOpen }}
    />,
    { wrapper: IntlWrapper },
  );

describe("PlayingSession: before the details arrive", () => {
  it("starts the player with the video id alone, the mini bar saying it loads", () => {
    loading("b", null);

    expect(player.shown).toEqual({ videoId: "b", video: null });
    expect(screen.getByRole("group", { name: "Läuft gerade" }).textContent).toContain(
      "Wird geladen",
    );
  });

  it("goes on through the list while the next video's details load", () => {
    loading("b", { ok: true, video: { ...VIDEO, videoId: "a" }, segments: [], list: WL });

    expect(player.shown?.video).toBeNull();
    player.onSkip?.(1);
    expect(play).toHaveBeenLastCalledWith("c", "WL");
  });

  it("shuffles a Playlist that arrives after its first video started", () => {
    const { rerender } = loading("a", null);
    rerender(
      <PlayingSession
        videoId="a"
        data={{ ok: true, video: { ...VIDEO, videoId: "a" }, segments: [], list: playlist("PL-0") }}
        onSound={onSound}
        actions={{ play, stop, open: true, setOpen }}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Zufällige Reihenfolge" }).getAttribute("aria-pressed"),
    ).toBe("true");
  });
});

describe("PlayingSession: full view", () => {
  it("closes the full view, which keeps the video playing behind the mini bar", () => {
    session({ ok: true, video: VIDEO, segments: [], list: null }, true);

    fireEvent.click(screen.getByRole("button", { name: "Läuft gerade schließen" }));
    expect(setOpen).toHaveBeenCalledWith(false);
  });
});

describe("PlayingSession: Shuffle", () => {
  it("shuffles a Playlist by default, and plays it in order once Shuffle is off", () => {
    // Shuffle from "a" over a, b, c, d then plays a, c, d, b
    vi.spyOn(Math, "random").mockReturnValue(0);
    session(
      { ok: true, video: { ...VIDEO, videoId: "a" }, segments: [], list: playlist("PL-1") },
      true,
    );
    const toggle = screen.getByRole("button", { name: "Zufällige Reihenfolge" });

    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    player.onSkip?.(1);
    expect(play).toHaveBeenLastCalledWith("c", "PL-1");

    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    player.onSkip?.(1);
    expect(play).toHaveBeenLastCalledWith("b", "PL-1");
  });

  it("keeps the shuffled order from video to video, so previous goes back to the one played", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    session(
      { ok: true, video: { ...VIDEO, videoId: "a" }, segments: [], list: playlist("PL-2") },
      true,
    );
    player.onSkip?.(1);
    expect(play).toHaveBeenLastCalledWith("c", "PL-2");
    cleanup();

    session(
      { ok: true, video: { ...VIDEO, videoId: "c" }, segments: [], list: playlist("PL-2") },
      true,
    );
    // The full view's buttons; in a browser the open sheet makes the mini bar inert
    const sheet = within(screen.getByRole("dialog"));
    fireEvent.click(sheet.getByRole("button", { name: "Vorheriges Video" }));
    expect(play).toHaveBeenLastCalledWith("a", "PL-2");
    fireEvent.click(sheet.getByRole("button", { name: "Nächstes Video" }));
    expect(play).toHaveBeenLastCalledWith("d", "PL-2");
  });
});

describe("PlayingSession: playing", () => {
  it("shows pause and how far the video is while it plays", () => {
    const element = document.createElement("video");
    for (const [key, value] of Object.entries({ paused: false, readyState: 4, duration: 200 })) {
      Object.defineProperty(element, key, { value });
    }
    element.currentTime = 50;
    player.element = element;

    session({ ok: true, video: VIDEO, segments: [], list: null });

    expect(screen.getAllByRole("button", { name: "Pause" }).length).toBeGreaterThan(0);
    const line = screen.getByRole("group", { name: "Läuft gerade" }).querySelector("span");
    expect(line?.style.scale).toBe("0.25 1");
  });

  it("closes the full view on Escape, and keeps it mounted so the <video> plays on", () => {
    const { rerender } = session({ ok: true, video: VIDEO, segments: [], list: null }, true);
    const sheet = screen.getByRole<HTMLDialogElement>("dialog", { name: "Läuft gerade" });

    // What Escape does in a browser
    sheet.close();
    expect(setOpen).toHaveBeenCalledWith(false);
    rerender(
      <PlayingSession
        videoId="b"
        data={{ ok: true, video: VIDEO, segments: [], list: null }}
        onSound={onSound}
        actions={{ play, stop, open: false, setOpen }}
      />,
    );
    expect(sheet.isConnected).toBe(true);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("PlayingSession: keys", () => {
  it("answers the player's keys: play, seek, volume, mute", () => {
    const element = document.createElement("video");
    Object.defineProperty(element, "duration", { value: 200 });
    const play = vi.fn<() => Promise<void>>(() => Promise.resolve());
    element.play = play;
    player.element = element;
    session({ ok: true, video: VIDEO, segments: [], list: null });
    const bar = screen.getByRole("group", { name: "Läuft gerade" });
    const press = (key: string, shiftKey = false) => {
      fireEvent.keyDown(bar, { key, shiftKey });
    };

    press(" ");
    press("k");
    expect(play).toHaveBeenCalledTimes(2);
    press("End");
    expect(element.currentTime).toBe(200);
    press("Home");
    press("ArrowRight", true);
    expect(element.currentTime).toBe(15);
    // The controls read the element again on its events
    fireEvent(element, new Event("timeupdate"));
    press("ArrowLeft");
    expect(element.currentTime).toBe(10);
    press("ArrowRight");
    element.volume = 0.5;
    fireEvent(element, new Event("volumechange"));
    press("ArrowDown");
    expect(element.volume).toBeCloseTo(0.45);
    press("ArrowUp");
    press("m");
    expect(element.muted).toBe(true);
    press("x");
  });
});

describe("PlayingSession list names", () => {
  it("names the Favourites in the user's language", () => {
    session({ ok: true, video: VIDEO, segments: [], list: WL }, true);
    expect(screen.getByRole("heading", { name: "Favoriten" })).toBeTruthy();
  });

  it("plays from a Local Copy with only what it keeps: no channel link, no heart, the phone's list by name", () => {
    session({ ok: true, video: VIDEO, segments: [], list: WL }, true);
    expect(screen.getByRole("link", { name: "Rick Astley" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Herz" })).toBeTruthy();
    cleanup();

    session(
      { ok: true, local: true, video: VIDEO, segments: [], list: { ...WL, id: "LOCAL" } },
      true,
    );

    expect(screen.getByRole("heading", { name: VIDEO.title })).toBeTruthy();
    expect(screen.getAllByText("Rick Astley")).toHaveLength(2);
    expect(screen.queryByRole("link", { name: "Rick Astley" })).toBeNull();
    // The heart needs the server
    expect(screen.queryByRole("button", { name: "Herz" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Auf dem Gerät" })).toBeTruthy();
  });
});
