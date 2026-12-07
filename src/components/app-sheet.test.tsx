// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { AppSheet } from "@/components/app-sheet";
import { stubDialog } from "@/lib/test-dialog";

stubDialog();
const onClose = vi.fn<() => void>();
const sheet = (open: boolean) => (
  <AppSheet open={open} onClose={onClose} label="Läuft" closeLabel="Schließen">
    <button type="button">Inhalt</button>
  </AppSheet>
);

afterEach(() => {
  cleanup();
  onClose.mockClear();
});

describe("AppSheet", () => {
  it("opens as a named modal dialog, and closes with the X", () => {
    render(sheet(true));
    const dialog = screen.getByRole<HTMLDialogElement>("dialog", { name: "Läuft" });

    expect(dialog.open).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Schließen" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("holds its own toast, since the page's is behind the modal", () => {
    render(sheet(true));

    expect(screen.getByRole("dialog").querySelector("output")).toBeTruthy();
  });

  it("reports a close the browser makes itself (Escape, back gesture)", () => {
    render(sheet(true));

    screen.getByRole<HTMLDialogElement>("dialog").close();

    expect(onClose).toHaveBeenCalled();
  });

  it("closes on a tap on the backdrop above it, not on one inside it nor a key press", () => {
    render(sheet(true));
    const dialog = screen.getByRole("dialog");
    vi.spyOn(dialog, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 100, 400, 600));

    fireEvent.click(screen.getByRole("button", { name: "Inhalt" }), { clientX: 10, clientY: 200 });
    // A key press on a button clicks at 0,0
    fireEvent.click(screen.getByRole("button", { name: "Inhalt" }), { clientX: 0, clientY: 0 });
    fireEvent.click(dialog, { clientX: 10, clientY: 200 });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(dialog, { clientX: 10, clientY: 50 });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("stays in the page while closed, but out of reach", () => {
    const { rerender, container } = render(sheet(true));
    rerender(sheet(false));

    const dialog = container.querySelector("dialog");
    expect(dialog?.open).toBe(false);
    expect(dialog?.hasAttribute("inert")).toBe(true);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
