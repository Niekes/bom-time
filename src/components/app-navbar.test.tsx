// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { de } from "@/lib/i18n/messages/de";

const { back, replace } = vi.hoisted(() => ({
  back: vi.fn<() => void>(),
  replace: vi.fn<(href: string) => void>(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ back, replace }) }));

const { AppNavbar } = await import("@/components/app-navbar");

const tapBack = (historyLength: number) => {
  vi.spyOn(window.history, "length", "get").mockReturnValue(historyLength);
  render(
    <NextIntlClientProvider locale="de" messages={de}>
      <AppNavbar title="Fado" back="/music/library" />
    </NextIntlClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Zurück" }));
};

describe("AppNavbar", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    back.mockClear();
    replace.mockClear();
  });

  it("shows the title, and its ‹ goes back to where the user came from", () => {
    tapBack(3);

    expect(screen.getByText("Fado")).toBeTruthy();
    expect(back).toHaveBeenCalledOnce();
    expect(replace).not.toHaveBeenCalled();
  });

  it("opened directly, with nothing to go back to, goes to the fallback page instead", () => {
    tapBack(1);

    expect(replace).toHaveBeenCalledWith("/music/library");
    expect(back).not.toHaveBeenCalled();
  });
});
