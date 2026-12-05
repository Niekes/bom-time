import { isValidElement, type ReactElement } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("@/app/globals.css", () => ({}));
vi.mock("next-intl/server", () => ({ getLocale: () => Promise.resolve("pt-PT") }));

const { default: RootLayout, metadata } = await import("@/app/layout");

type Wrapper = ReactElement<{ children: Wrapper | string }>;

describe("RootLayout", () => {
  it("wraps the page in the messages and providers inside a document in the user's language", async () => {
    const html = (await RootLayout({ children: "page" })) as ReactElement<{
      lang: string;
      children: Wrapper;
    }>;

    expect(html.props.lang).toBe("pt-PT");
    const intl = html.props.children.props.children as Wrapper;
    const providers = intl.props.children as Wrapper;
    expect(isValidElement(providers)).toBe(true);
    expect(providers.props.children).toBe("page");
    expect(metadata.title).toBe("Bom Time");
  });
});
