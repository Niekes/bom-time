// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { SkipNotice } from "@/features/music/components/skip-notice";
import { pt } from "@/lib/i18n/messages/pt";

afterEach(cleanup);

describe("SkipNotice", () => {
  it("names the skipped part in Portuguese and offers to jump back", () => {
    const onJumpBack = vi.fn<() => void>();
    render(
      <NextIntlClientProvider locale="pt-BR" messages={pt}>
        <SkipNotice
          segment={{ id: "a", category: "selfpromo", start: 1, end: 9 }}
          onJumpBack={onJumpBack}
          onHold={() => undefined}
        />
      </NextIntlClientProvider>,
    );

    expect(screen.getByRole("status").textContent).toMatch(/Pulado: Autopromoção/);
    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect(onJumpBack).toHaveBeenCalled();
  });
});
