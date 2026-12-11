// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { AppToast } from "@/components/app-toast";
import { showToast, toastWhen } from "@/lib/toast";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const opened = () => !screen.getByRole("status").className.includes("opacity-0");

describe("AppToast", () => {
  it("shows the note in a status region, then hides it after 2.5 s", () => {
    render(<AppToast />);
    expect(opened()).toBe(false);

    act(() => {
      showToast("Gespeichert");
    });
    expect(screen.getByRole("status").textContent).toBe("Gespeichert");
    expect(opened()).toBe(true);

    act(() => {
      vi.advanceTimersByTime(2500);
    });
    expect(opened()).toBe(false);
  });

  it("replaces the note showing, and keeps the new one its full time", () => {
    render(<AppToast />);
    act(() => {
      showToast("Eins");
      vi.advanceTimersByTime(2000);
      showToast("Zwei");
      vi.advanceTimersByTime(2000);
    });

    expect(screen.getByRole("status").textContent).toBe("Zwei");
    expect(opened()).toBe(true);
  });

  it("says how a promise ended, and keeps quiet on a failure it has no text for", async () => {
    render(<AppToast />);

    await act(async () => {
      toastWhen(Promise.resolve(), "Gespeichert", "Fehler");
      toastWhen(Promise.reject(new Error("no")), "Nie");
      await Promise.resolve();
    });
    expect(screen.getByRole("status").textContent).toBe("Gespeichert");

    await act(async () => {
      toastWhen(Promise.reject(new Error("no")), "Nie", "Fehler");
      await Promise.resolve();
    });
    expect(screen.getByRole("status").textContent).toBe("Fehler");
  });

  it("renders closed and empty on the server, whatever the page shows", () => {
    showToast("Gespeichert");
    const html = renderToString(<AppToast />);

    expect(html).toContain("opacity-0");
    expect(html).not.toContain("Gespeichert");
  });
});

describe("AppToast placement", () => {
  // jsdom does no hit-testing: these pin the classes that do it, and that they reach the pill
  it("lets taps through the strip but not the pill, inset 4.5rem from each side", () => {
    render(<AppToast />);
    act(() => {
      showToast("Gespeichert");
    });

    const strip = screen.getByRole("status");
    expect(strip.className).toMatch(/(^| )pointer-events-none( |$)/);
    expect(strip.className).toContain("*:pointer-events-auto");
    // `*:` reaches only direct children, so the pill (Konsta's rounded-2xl) must be one
    expect(strip.firstElementChild?.className).toContain("rounded-2xl");
    expect(strip.className).toContain("left-safe-18!");
    expect(strip.className).toContain("right-safe-18!");
  });
});
