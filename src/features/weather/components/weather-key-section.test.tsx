// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { AppToast } from "@/components/app-toast";
import { WeatherKeySection } from "@/features/weather/components/weather-key-section";
import { WeatherTestWrapper as wrapper } from "@/features/weather/utils/test-wrapper";
import { stubDialog } from "@/lib/test-dialog";

// The phone's storage, behind ahooks' hook, which client code (and so these tests) must use
const { stored } = vi.hoisted(() => ({ stored: new Map<string, unknown>() }));
vi.mock("ahooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("ahooks")>()),
  useLocalStorageState: (key: string) => [stored.get(key)],
}));

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);
stubDialog();

const KEY = "0123456789abcdef0123456789abcdef";

const enter = (key: string) => {
  fireEvent.change(screen.getByLabelText("OpenWeather-Schlüssel"), { target: { value: key } });
  fireEvent.click(screen.getByRole("button", { name: "Speichern" }));
};

// With the toast the app shows above every page
const show = (saved: boolean) =>
  render(
    <>
      <WeatherKeySection saved={saved} />
      <AppToast />
    </>,
    { wrapper },
  );

const sent = () => JSON.parse(fetchMock.mock.calls.at(-1)?.[1]?.body as string) as unknown;

afterEach(() => {
  cleanup();
  stored.clear();
  vi.clearAllMocks();
});

describe("WeatherKeySection", () => {
  it("saves a key and from then on only says one is saved", async () => {
    fetchMock.mockResolvedValue(Response.json({ saved: true }));
    show(false);

    enter(` ${KEY} `);

    // The saved key's line, not the toast saying the same
    expect(await screen.findByText("Schlüssel gespeichert", { ignore: "output *" })).toBeTruthy();
    expect(sent()).toEqual({ key: KEY });
    expect(screen.queryByLabelText("OpenWeather-Schlüssel")).toBeNull();
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe("Schlüssel gespeichert");
    });
  });

  it("removes the saved key after asking", async () => {
    fetchMock.mockResolvedValue(Response.json({ saved: false }));
    show(true);

    fireEvent.click(screen.getByRole("button", { name: "Entfernen" }));
    fireEvent.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: "Entfernen" }),
    );

    expect(await screen.findByLabelText("OpenWeather-Schlüssel")).toBeTruthy();
    expect(sent()).toEqual({ key: null });
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe("Schlüssel entfernt");
    });
  });

  it("says a failed removal through the toast, not as a rejected key", async () => {
    fetchMock.mockResolvedValue(Response.json({ error: "unavailable" }, { status: 502 }));
    show(true);

    fireEvent.click(screen.getByRole("button", { name: "Entfernen" }));
    fireEvent.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: "Entfernen" }),
    );

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe(
        "Das hat nicht geklappt. Bitte versuche es noch einmal.",
      );
    });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText("Schlüssel gespeichert", { ignore: "output *" })).toBeTruthy();
  });

  it("replaces the key, or goes back without changing it", () => {
    show(true);

    fireEvent.click(screen.getByRole("button", { name: "Ersetzen" }));
    fireEvent.click(screen.getByRole("button", { name: "Abbrechen" }));

    expect(screen.getByText("Schlüssel gespeichert", { ignore: "output *" })).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("WeatherKeySection, the last reading", () => {
  it("names when the phone last read the Weather", async () => {
    stored.set("bom-time:weather", { weather: { readAt: "2026-12-07T13:05:00Z" }, lat: 0, lon: 0 });
    show(true);

    expect(await screen.findByText("Zuletzt aktualisiert")).toBeTruthy();
    expect(screen.getByText(/^07\.12\., \d\d:\d\d$/)).toBeTruthy();
  });

  it("names no time before a first reading", () => {
    show(true);

    expect(screen.queryByText("Zuletzt aktualisiert")).toBeNull();
  });
});

describe("WeatherKeySection, when saving fails", () => {
  it("says when OpenWeather refuses the key, cannot check it, or today's calls are used up", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ error: "badKey" }, { status: 422 }));
    show(false);

    enter(KEY);
    expect((await screen.findByRole("alert")).textContent).toMatch(/kennt diesen Schlüssel nicht/);

    fetchMock.mockResolvedValueOnce(Response.json({ error: "unavailable" }, { status: 502 }));
    enter(KEY);
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toMatch(/später/);
    });

    fetchMock.mockResolvedValueOnce(Response.json({ error: "limit" }, { status: 429 }));
    enter(KEY);
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toMatch(/morgen/);
    });
  });
});
