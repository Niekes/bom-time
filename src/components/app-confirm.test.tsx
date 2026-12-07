// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { AppConfirm } from "@/components/app-confirm";
import { stubDialog } from "@/lib/test-dialog";

stubDialog();
const onClose = vi.fn<() => void>();
const onConfirm = vi.fn<() => void>();
const confirm = (open: boolean) => (
  <AppConfirm
    open={open}
    onClose={onClose}
    onConfirm={onConfirm}
    title="Löschen?"
    text="Das lässt sich nicht rückgängig machen."
    confirmLabel="Löschen"
    cancelLabel="Abbrechen"
    destructive
  />
);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AppConfirm", () => {
  it("asks in a named modal alert, and confirms", () => {
    render(confirm(true));
    const dialog = screen.getByRole<HTMLDialogElement>("alertdialog", { name: "Löschen?" });

    expect(dialog.open).toBe(true);
    expect(screen.getByText("Das lässt sich nicht rückgängig machen.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Löschen" }));

    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledOnce();
    expect(dialog.open).toBe(false);
  });

  it("cancels without confirming", () => {
    render(confirm(true));

    fireEvent.click(screen.getByRole("button", { name: "Abbrechen" }));

    expect(onConfirm).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("shuts when its caller closes it, and stays shut", () => {
    const { container, rerender } = render(confirm(true));
    rerender(confirm(false));

    expect(container.querySelector("dialog")?.open).toBe(false);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
