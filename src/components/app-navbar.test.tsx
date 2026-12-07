// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { de } from "@/lib/i18n/messages/de";

const { back, push, replace } = vi.hoisted(() => ({
  back: vi.fn<() => void>(),
  push: vi.fn<(href: string) => void>(),
  replace: vi.fn<(href: string) => void>(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ back, push, replace }) }));

const { AppNavbar } = await import("@/components/app-navbar");

const tapBack = (historyLength: number, up = false) => {
  vi.spyOn(window.history, "length", "get").mockReturnValue(historyLength);
  render(
    <NextIntlClientProvider locale="de" messages={de}>
      <AppNavbar title="Fado" back="/music/library" up={up} />
    </NextIntlClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Zurück" }));
};

describe("AppNavbar", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    back.mockClear();
    replace.mockClear();
    push.mockClear();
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

  it("with up, always goes to the page above, even with history to go back through", () => {
    tapBack(3, true);

    expect(push).toHaveBeenCalledWith("/music/library");
    expect(back).not.toHaveBeenCalled();
  });
});
