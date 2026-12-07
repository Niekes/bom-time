// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { WeatherKeySection } from "@/features/weather/components/weather-key-section";
import { WeatherTestWrapper as wrapper } from "@/features/weather/utils/test-wrapper";

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);

const KEY = "0123456789abcdef0123456789abcdef";

const enter = (key: string) => {
  fireEvent.change(screen.getByLabelText("OpenWeather-Schlüssel"), { target: { value: key } });
  fireEvent.click(screen.getByRole("button", { name: "Speichern" }));
};

const sent = () => JSON.parse(fetchMock.mock.calls.at(-1)?.[1]?.body as string) as unknown;

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("WeatherKeySection", () => {
  it("saves a key and from then on only says one is saved", async () => {
    fetchMock.mockResolvedValue(Response.json({ saved: true }));
    render(<WeatherKeySection saved={false} />, { wrapper });

    enter(` ${KEY} `);

    expect(await screen.findByText("Schlüssel gespeichert")).toBeTruthy();
    expect(sent()).toEqual({ key: KEY });
    expect(screen.queryByLabelText("OpenWeather-Schlüssel")).toBeNull();
  });

  it("removes the saved key at once", async () => {
    fetchMock.mockResolvedValue(Response.json({ saved: false }));
    render(<WeatherKeySection saved />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "Entfernen" }));

    expect(await screen.findByLabelText("OpenWeather-Schlüssel")).toBeTruthy();
    expect(sent()).toEqual({ key: null });
  });

  it("replaces the key, or goes back without changing it", () => {
    render(<WeatherKeySection saved />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "Ersetzen" }));
    fireEvent.click(screen.getByRole("button", { name: "Abbrechen" }));

    expect(screen.getByText("Schlüssel gespeichert")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("says when OpenWeather refuses the key, cannot check it, or today's calls are used up", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ error: "badKey" }, { status: 422 }));
    render(<WeatherKeySection saved={false} />, { wrapper });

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
