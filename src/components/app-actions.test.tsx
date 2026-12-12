// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { AppActions } from "@/components/app-actions";
import { stubDialog } from "@/lib/test-dialog";

stubDialog();
const onClose = vi.fn<() => void>();
const onPick = vi.fn<() => void>();

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const renderActions = (open = true) =>
  render(
    <AppActions
      open={open}
      onClose={onClose}
      label="Welches?"
      options={[{ key: "a", label: "Granola", onPick }]}
      cancelLabel="Abbrechen"
    />,
  );

describe("AppActions", () => {
  it("picks an option in a named modal sheet, closing it", () => {
    renderActions();
    const dialog = screen.getByRole<HTMLDialogElement>("dialog", { name: "Welches?" });
    expect(dialog.open).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Granola" }));

    expect(onPick).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("cancels on Cancel and on a tap beside it, not on its label", () => {
    renderActions();
    fireEvent.click(screen.getByText("Welches?"));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("dialog"));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("cancels on Cancel", () => {
    renderActions();
    fireEvent.click(screen.getByRole("button", { name: "Abbrechen" }));

    expect(onClose).toHaveBeenCalledOnce();
    expect(onPick).not.toHaveBeenCalled();
  });

  it("stays rendered while closed, inert and invisible where translate does not run", () => {
    const { container } = renderActions(false);
    const dialog = container.querySelector("dialog");

    expect(dialog?.open).toBe(false);
    expect(dialog?.hasAttribute("inert")).toBe(true);
    expect(dialog?.classList.contains("invisible")).toBe(true);
  });
});
