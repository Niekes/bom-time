// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { AppSheet } from "@/components/app-sheet";
import { stubDialog } from "@/lib/test-dialog";

stubDialog();
const onClose = vi.fn<() => void>();
const sheet = (open: boolean) => (
  <AppSheet
    open={open}
    onClose={onClose}
    label="Läuft"
    closeLabel="Schließen"
    right={<button type="button">Herz</button>}
  >
    <button type="button">Inhalt</button>
  </AppSheet>
);

afterEach(() => {
  cleanup();
  onClose.mockClear();
  vi.unstubAllGlobals();
});

describe("AppSheet", () => {
  it("opens as a named modal dialog with its header, and closes with its close button", () => {
    render(sheet(true));
    const dialog = screen.getByRole<HTMLDialogElement>("dialog", { name: "Läuft" });

    expect(dialog.open).toBe(true);
    expect(dialog.textContent).toContain("Läuft");
    expect(screen.getByRole("button", { name: "Herz" })).toBeTruthy();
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

  it("stays in the page while closed, but out of reach", () => {
    const { rerender, container } = render(sheet(true));
    rerender(sheet(false));

    const dialog = container.querySelector("dialog");
    expect(dialog?.open).toBe(false);
    expect(dialog?.hasAttribute("inert")).toBe(true);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("AppSheet's header and size", () => {
  it("puts what it is given in the header's middle in place of the label", () => {
    render(
      <AppSheet open onClose={onClose} label="Suchen" closeLabel="Schließen" middle={<input />}>
        <p>Treffer</p>
      </AppSheet>,
    );

    const dialog = screen.getByRole("dialog", { name: "Suchen" });
    expect(screen.getByRole("textbox")).toBeTruthy();
    expect(dialog.textContent).not.toContain("Suchen");
  });

  it("spans only the visible screen while open, above the keyboard", () => {
    const visible = Object.assign(new EventTarget(), { height: 800, offsetTop: 0 });
    vi.stubGlobal("visualViewport", visible);
    const { rerender } = render(sheet(true));
    const dialog = screen.getByRole("dialog");
    expect(dialog.style.height).toBe("800px");

    visible.height = 450;
    visible.offsetTop = 30;
    visible.dispatchEvent(new Event("resize"));
    expect(dialog.style.height).toBe("450px");
    expect(dialog.style.top).toBe("480px");

    rerender(sheet(false));
    expect(dialog.style.height).toBe("");
  });
});
