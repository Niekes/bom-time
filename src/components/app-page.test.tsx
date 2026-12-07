// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vite-plus/test";

import { de } from "@/lib/i18n/messages/de";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));

const { AppPage } = await import("@/components/app-page");

const statusBarGlass = (props: { back?: string }) =>
  render(
    <NextIntlClientProvider locale="de" messages={de}>
      <AppPage title="Fado" {...props} />
    </NextIntlClientProvider>,
  ).container.querySelector(".k-glass.fixed.top-0");

describe("AppPage", () => {
  it("puts glass behind the status bar on a main page", () => {
    expect(statusBarGlass({})).not.toBeNull();
  });

  it("leaves the status bar to Konsta's navbar, which blurs behind it itself, on a subpage", () => {
    expect(statusBarGlass({ back: "/music/library" })).toBeNull();
  });
});
