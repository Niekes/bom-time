// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

const { pathname } = vi.hoisted(() => ({ pathname: { current: "/music/library" } }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }));

const { AppTabbar, preventKonstaDoubleClick } = await import("@/components/app-tabbar");

const TABS = [
  { href: "/music", label: "Feed", exact: true, icon: null },
  { href: "/music/library", label: "Library", exact: false, icon: null },
];

const tabbar = () => <AppTabbar label="Tabs" tabs={TABS} />;
const marked = () =>
  screen.getAllByRole("link").map((link) => ({
    pill: link.closest(".k-tabbar-link-active") !== null,
    current: link.getAttribute("aria-current"),
  }));

describe("AppTabbar", () => {
  it("keeps the pill on the tab a page of no tab was opened from, without calling it current", () => {
    const { rerender } = render(tabbar());
    expect(marked()[1]).toEqual({ pill: true, current: "page" });

    pathname.current = "/music/channel/UC1";
    rerender(tabbar());
    expect(marked()).toEqual([
      { pill: false, current: null },
      { pill: true, current: null },
    ]);

    pathname.current = "/music";
    rerender(tabbar());
    expect(marked()[0]).toEqual({ pill: true, current: "page" });
  });

  it("puts the pill on the first tab on a cold load into a page of no tab", () => {
    pathname.current = "/music/channel/UC1";
    render(tabbar());
    expect(marked()[0]).toEqual({ pill: true, current: null });
  });

  it("stops the browser following the href after Konsta's own click, so a tap stays a soft navigation", () => {
    const onClick = preventKonstaDoubleClick();
    const click = (isTrusted: boolean) => {
      const preventDefault = vi.fn<() => void>();
      onClick({ nativeEvent: { isTrusted }, preventDefault });
      return preventDefault.mock.calls.length;
    };
    expect(click(true)).toBe(0); // a tap on the current tab: Konsta clicks nothing
    expect([click(false), click(true), click(true)]).toEqual([0, 1, 0]);
  });
});
