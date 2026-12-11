// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vite-plus/test";

import { AppSearchbar } from "@/components/app-searchbar";
import { de } from "@/lib/i18n/messages/de";

const renderSearchbar = (cancel = true) => {
  render(
    <NextIntlClientProvider locale="de" messages={de}>
      <AppSearchbar
        label="Suchen"
        placeholder="Was?"
        defaultValue="fado"
        maxLength={5}
        cancel={cancel}
      />
    </NextIntlClientProvider>,
  );
  return screen.getByRole<HTMLInputElement>("textbox", { name: "Suchen" });
};

describe("AppSearchbar", () => {
  it("keeps what is typed, cut to the longest query allowed", () => {
    const input = renderSearchbar();

    fireEvent.input(input, { target: { value: "amália rodrigues" } });

    expect(input.value).toBe("amáli");
  });

  it("empties with the clear button and with Cancel, labelled in the user's language", () => {
    const input = renderSearchbar();

    fireEvent.click(screen.getByRole("button", { name: "Leeren" }));
    expect(input.value).toBe("");

    fireEvent.input(input, { target: { value: "fado" } });
    const [cancel] = screen.getAllByRole("button", { name: "Abbrechen" });
    if (cancel) fireEvent.click(cancel);
    expect(input.value).toBe("");
  });

  it("leaves Cancel out when asked", () => {
    renderSearchbar(false);

    expect(screen.queryByRole("button", { name: "Abbrechen" })).toBeNull();
  });
});
