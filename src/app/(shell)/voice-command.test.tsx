// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { VoiceCommand } from "@/app/(shell)/voice-command";
import { PlayingProvider } from "@/features/music/components/playing";
import { IntlWrapper } from "@/lib/i18n/test-intl";
import { stubDialog } from "@/lib/test-dialog";
import { showToast } from "@/lib/toast";

// The browser's speech recognition as a fake: each tap makes one, `say` hands it a sentence
const { speech, play, push, state } = vi.hoisted(() => ({
  // The Library as loaded, or not yet, and what is Playing
  state: { loaded: true },
  play: vi.fn<(...args: unknown[]) => Promise<never>>(() => new Promise<never>(() => undefined)),
  push: vi.fn<(href: string) => void>(),
  speech: { made: [] as FakeRecognition[] },
}));
class FakeRecognition {
  lang = "";
  continuous = false;
  stop = vi.fn<() => void>();
  onresult = vi.fn<(event: { results: { transcript: string }[][] }) => void>();
  onerror = vi.fn<(event: { error: string }) => void>();
  onend = vi.fn<() => void>();
  listeners = new Map<string, (event: { error?: string }) => void>();
  addEventListener = (type: string, listener: (event: { error?: string }) => void) => {
    this.listeners.set(type, listener);
  };
  start = vi.fn<() => void>();
  // Never ends on its own, like a stuck one
  aborted = vi.fn<() => void>();
  abort = () => {
    this.aborted();
  };
  constructor() {
    speech.made.push(this);
  }
}
vi.mock("@/lib/toast", () => ({ showToast: vi.fn<(text: string) => void>() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
// The real Playing, without its player: a Song played asks for what it needs to play
vi.mock("@/features/music/api/saved-progress", () => ({ fetchPlaying: play }));
vi.mock("@/features/music/api/local-copy-store", () => ({
  localPlaying: () => Promise.resolve(null),
}));
vi.mock("@/features/music/components/playing-session", () => ({ PlayingSession: () => null }));
vi.mock("@/features/music/api/use-saved-videos", () => ({
  useSavedVideos: () => ({
    data: state.loaded ? [{ videoId: "v1", title: "Menos é Mais", author: "Grupo" }] : undefined,
  }),
}));
vi.mock("@/features/music/api/use-history", () => ({
  useHistory: () => ({
    data: state.loaded ? [{ videoId: "v2", title: "Mais uma vez", author: "Renato" }] : undefined,
  }),
}));
vi.mock("@/features/music/api/use-saved-playlists", () => ({
  useSavedPlaylists: () => ({
    data: state.loaded ? [{ playlistId: "PL1", title: "Bossa", author: "Tom" }] : undefined,
  }),
}));
const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>
    <IntlWrapper>
      <PlayingProvider>{children}</PlayingProvider>
    </IntlWrapper>
  </QueryClientProvider>
);
const mic = () => screen.getByRole("button", { name: /Sprachbefehl|Zuhören beenden/ });
const tap = () => {
  fireEvent.click(mic());
};
const last = () => {
  const made = speech.made.at(-1);
  if (!made) throw new Error("no tap yet");
  return made;
};
/** A tap, a sentence heard, and the end, as the browser does it */
const say = (sentence: string) => {
  tap();
  act(() => {
    last().onresult({ results: [[{ transcript: sentence }]] });
    last().onend();
  });
};

beforeEach(() => {
  state.loaded = true;
  fetchMock.mockImplementation(() =>
    Promise.resolve(Response.json([{ slug: "granola", title: "Granola" }])),
  );
  speech.made = [];
  vi.stubGlobal("webkitSpeechRecognition", FakeRecognition);
  vi.clearAllMocks();
  stubDialog();
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
});

describe("VoiceCommand", () => {
  it("listens in the user's Language with a fresh recognition on every tap", () => {
    render(<VoiceCommand />, { wrapper });
    say("öffne Bossa");
    tap();

    expect(speech.made).toHaveLength(2);
    expect(last().lang).toBe("de-DE");
    expect(last().start).toHaveBeenCalled();
  });

  it("opens a sure match despite a typo", async () => {
    render(<VoiceCommand />, { wrapper });

    // Spoken again until the Recipes have loaded from the server
    await waitFor(() => {
      say("öffne das Gronola Rezept");
      expect(push).toHaveBeenCalledWith("/dashboard/recipes/granola");
    });
  });

  it("opens a Saved Playlist and a page", () => {
    render(<VoiceCommand />, { wrapper });
    say("öffne Bossa");
    expect(push).toHaveBeenCalledWith("/music/playlist/PL1");

    say("geh zu Profil");
    expect(push).toHaveBeenCalledWith("/dashboard/profile");
  });
});

describe("VoiceCommand's mic", () => {
  it("shows it listens, stops on a second tap, and says when the mic fails", () => {
    render(<VoiceCommand />, { wrapper });
    tap();
    fireEvent.click(screen.getByRole("button", { name: "Zuhören beenden", pressed: true }));
    expect(last().stop).toHaveBeenCalled();
    expect(speech.made).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Sprachbefehl", pressed: false })).toBeDefined();

    // A late end of the stopped one leaves the next listening
    const stopped = last();
    tap();
    act(() => {
      stopped.onend();
    });
    expect(screen.getByRole("button", { name: "Zuhören beenden" })).toBeDefined();

    act(() => {
      last().onerror({ error: "no-speech" });
    });
    expect(showToast).not.toHaveBeenCalled();
    act(() => {
      last().onerror({ error: "not-allowed" });
    });
    expect(showToast).toHaveBeenCalledWith("Das Mikrofon geht gerade nicht.");
  });

  it("finds nothing before the Library has loaded", () => {
    state.loaded = false;
    const { unmount } = render(<VoiceCommand />, { wrapper });
    say("spiel Menos é Mais");
    expect(play).not.toHaveBeenCalled();

    tap();
    unmount();
    expect(last().aborted).toHaveBeenCalled();
  });

  it("plays a Song", () => {
    render(<VoiceCommand />, { wrapper });
    say("spiel Menos é Mais");

    expect(play).toHaveBeenCalledWith("v1", null);
    // Now above the Mini Bar
    expect(screen.getByRole("button", { name: "Sprachbefehl" }).parentElement?.className).toContain(
      "4.5rem",
    );
  });
});

describe("VoiceCommand's hold", () => {
  it("listens while held and ends it on release; a short press listens on", () => {
    Element.prototype.setPointerCapture = vi.fn<(id: number) => void>();
    const now = vi.spyOn(Date, "now").mockReturnValue(1000);
    render(<VoiceCommand />, { wrapper });
    // A cancel with nothing listening stops nothing
    fireEvent.pointerCancel(mic());
    expect(speech.made).toHaveLength(0);

    fireEvent.pointerDown(mic());
    now.mockReturnValue(1100);
    fireEvent.pointerUp(mic());
    // The click after a press toggles nothing more
    fireEvent.click(mic(), { detail: 1 });
    expect(speech.made).toHaveLength(1);
    expect(last().stop).not.toHaveBeenCalled();
    expect(last().continuous).toBe(true);
    fireEvent.pointerDown(mic());
    expect(last().stop).toHaveBeenCalled();

    fireEvent.pointerDown(mic());
    now.mockReturnValue(2000);
    fireEvent.pointerUp(mic());
    expect(last().stop).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Sprachbefehl", pressed: false })).toBeDefined();
  });

  it("aborts a stopped one that heard nothing, and before the next listening", () => {
    vi.useFakeTimers();
    render(<VoiceCommand />, { wrapper });
    tap();
    tap();
    const stopped = last();
    expect(stopped.aborted).not.toHaveBeenCalled();
    tap();
    expect(stopped.aborted).toHaveBeenCalledTimes(1);
    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(stopped.aborted).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it("ends the listening itself on the first sentence, never leaving it to the browser", () => {
    render(<VoiceCommand />, { wrapper });
    tap();
    act(() => {
      last().onresult({ results: [[{ transcript: "öffne Bossa" }]] });
    });
    expect(last().aborted).toHaveBeenCalled();
  });
});

describe("VoiceCommand's log", () => {
  it("copies every tap, event and sentence heard", async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<VoiceCommand />, { wrapper });
    say("öffne Bossa");
    act(() => {
      last().listeners.get("error")?.({ error: "audio-capture" });
      last().listeners.get("end")?.({});
    });
    fireEvent.click(screen.getByRole("button", { name: "Sprachprotokoll kopieren" }));

    await waitFor(() => {
      expect(showToast).toHaveBeenCalledWith("Sprachprotokoll kopiert");
    });
    const text = writeText.mock.calls[0]?.[0] ?? "";
    expect(text).toContain("tap");
    expect(text).toContain("heard: öffne Bossa");
    expect(text).toContain("error audio-capture");
    expect(text).toMatch(/end $/m);
  });
});

describe("VoiceCommand's Choice", () => {
  it("asks with a Choice when several match, and acts on the pick", () => {
    render(<VoiceCommand />, { wrapper });
    say("spiel mais");
    fireEvent.click(screen.getByText("Mais uma vez · Renato"));

    expect(play).toHaveBeenCalledWith("v2", null);
  });

  it("closes the Choice on Cancel, acting on nothing, and keeps it on the sheet as it slides out", () => {
    render(<VoiceCommand />, { wrapper });
    say("spiel mais");
    fireEvent.click(screen.getByRole("button", { name: "Abbrechen" }));

    expect(play).not.toHaveBeenCalled();
    expect(screen.getByText("Mais uma vez · Renato").closest("dialog")?.hasAttribute("inert")).toBe(
      true,
    );
  });

  it("says when nothing matches", () => {
    render(<VoiceCommand />, { wrapper });
    say("öffne Pizza");

    expect(showToast).toHaveBeenCalledWith("Nichts gefunden für „öffne Pizza“");
  });

  it("is not rendered on the server, which cannot know the browser", () => {
    expect(renderToString(wrapper({ children: <VoiceCommand /> }))).not.toContain("button");
  });

  it("is hidden where the browser cannot listen, and Offline", () => {
    vi.stubGlobal("webkitSpeechRecognition", undefined);
    const { unmount } = render(<VoiceCommand />, { wrapper });
    expect(screen.queryByRole("button", { name: "Sprachbefehl" })).toBeNull();
    unmount();

    vi.stubGlobal("webkitSpeechRecognition", FakeRecognition);
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    render(<VoiceCommand />, { wrapper });
    expect(screen.queryByRole("button", { name: "Sprachbefehl" })).toBeNull();
  });
});
