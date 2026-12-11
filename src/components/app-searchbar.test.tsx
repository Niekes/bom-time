// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vite-plus/test";

import { AppSearchbar } from "@/components/app-searchbar";
import { de } from "@/lib/i18n/messages/de";

const renderSearchbar = () => {
  render(
    <NextIntlClientProvider locale="de" messages={de}>
      <AppSearchbar label="Suchen" placeholder="Was?" defaultValue="fado" maxLength={5} />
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

  it("empties with Cancel, labelled in the user's language, and has no clear button", () => {
    const input = renderSearchbar();

    expect(screen.queryByRole("button", { name: "Leeren" })).toBeNull();
    const [cancel] = screen.getAllByRole("button", { name: "Abbrechen" });
    if (cancel) fireEvent.click(cancel);
    expect(input.value).toBe("");
  });
});
