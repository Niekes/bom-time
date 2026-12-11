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

// annyang as a fake: `say` hands a sentence to the "result" callbacks
const { speech, play, push, state } = vi.hoisted(() => {
  const callbacks = new Map<string, ((...args: unknown[]) => void)[]>();
  return {
    // The Library as loaded, or not yet, and what is Playing
    state: { loaded: true },
    play: vi.fn<(...args: unknown[]) => Promise<never>>(() => new Promise<never>(() => undefined)),
    push: vi.fn<(href: string) => void>(),
    speech: {
      callbacks,
      supported: true,
      start: vi.fn<(options: object) => void>(),
      abort: vi.fn<() => void>(),
      fire: (type: string, ...args: unknown[]) => {
        for (const callback of callbacks.get(type) ?? []) callback(...args);
      },
      setLanguage: vi.fn<(language: string) => void>(),
      say: (sentence: string) => {
        for (const callback of callbacks.get("result") ?? []) callback([sentence]);
      },
    },
  };
});
vi.mock("annyang", () => ({
  default: {
    isSpeechRecognitionSupported: () => speech.supported,
    setLanguage: speech.setLanguage,
    start: speech.start,
    abort: speech.abort,
    addCallback: (type: string, callback: (...args: unknown[]) => void) => {
      speech.callbacks.set(type, [...(speech.callbacks.get(type) ?? []), callback]);
      return () => {
        speech.callbacks.set(
          type,
          (speech.callbacks.get(type) ?? []).filter((other) => other !== callback),
        );
      };
    },
  },
}));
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
const say = (sentence: string) => {
  act(() => {
    speech.say(sentence);
  });
};

// The Recipes load from the server: wait for them before speaking
const renderLoaded = async () => {
  render(<VoiceCommand />, { wrapper });
  await waitFor(() => {
    expect(fetchMock).toHaveBeenCalled();
  });
  await act(() => Promise.resolve());
};

beforeEach(() => {
  state.loaded = true;
  fetchMock.mockImplementation(() =>
    Promise.resolve(Response.json([{ slug: "granola", title: "Granola" }])),
  );
  speech.callbacks.clear();
  speech.supported = true;
  vi.clearAllMocks();
  stubDialog();
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
});

describe("VoiceCommand", () => {
  it("listens in the user's Language on a tap", () => {
    render(<VoiceCommand />, { wrapper });
    fireEvent.click(screen.getByRole("button", { name: "Sprachbefehl" }));

    expect(speech.setLanguage).toHaveBeenCalledWith("de-DE");
    expect(speech.start).toHaveBeenCalled();
  });

  it("opens a sure match despite a typo", async () => {
    await renderLoaded();
    say("öffne das Gronola Rezept");

    expect(push).toHaveBeenCalledWith("/dashboard/recipes/granola");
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
    act(() => {
      speech.fire("start");
    });
    fireEvent.click(screen.getByRole("button", { name: "Zuhören beenden", pressed: true }));
    expect(speech.abort).toHaveBeenCalled();
    expect(speech.start).not.toHaveBeenCalled();

    act(() => {
      speech.fire("end");
      speech.fire("error");
      speech.fire("errorPermissionDenied");
    });
    expect(screen.getByRole("button", { name: "Sprachbefehl", pressed: false })).toBeDefined();
    expect(showToast).toHaveBeenCalledWith("Das Mikrofon geht gerade nicht.");
  });

  it("finds nothing before the Library has loaded", () => {
    state.loaded = false;
    const { unmount } = render(<VoiceCommand />, { wrapper });
    say("spiel Menos é Mais");

    expect(play).not.toHaveBeenCalled();
    unmount();
    expect(speech.callbacks.get("result")).toEqual([]);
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

describe("VoiceCommand's Choice", () => {
  it("asks with a Choice when several match, and acts on the pick", () => {
    render(<VoiceCommand />, { wrapper });
    say("spiel mais");
    fireEvent.click(screen.getByText("Mais uma vez · Renato"));

    expect(play).toHaveBeenCalledWith("v2", null);
  });

  it("closes the Choice on Cancel, acting on nothing", () => {
    render(<VoiceCommand />, { wrapper });
    say("spiel mais");
    fireEvent.click(screen.getByRole("button", { name: "Abbrechen" }));

    expect(play).not.toHaveBeenCalled();
    expect(screen.queryByText("Mais uma vez · Renato")).toBeNull();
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
    speech.supported = false;
    const { unmount } = render(<VoiceCommand />, { wrapper });
    expect(screen.queryByRole("button", { name: "Sprachbefehl" })).toBeNull();
    unmount();

    speech.supported = true;
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    render(<VoiceCommand />, { wrapper });
    expect(screen.queryByRole("button", { name: "Sprachbefehl" })).toBeNull();
  });
});
