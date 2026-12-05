import { isValidElement, type ReactElement } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("@/app/globals.css", () => ({}));
vi.mock("next-intl/server", () => ({ getLocale: () => Promise.resolve("pt-BR") }));

const { default: RootLayout, metadata } = await import("@/app/layout");
const { UpdateBar } = await import("@/features/update/components/update-bar");

type Wrapper = ReactElement<{ children: Wrapper | string }>;

describe("RootLayout", () => {
  vi.stubEnv("NEXT_DEPLOYMENT_ID", "build-1");

  it("wraps the page in the messages and providers, with the Update bar, inside a document in the user's language", async () => {
    const html = (await RootLayout({ children: "page" })) as ReactElement<{
      lang: string;
      children: Wrapper;
    }>;

    expect(html.props.lang).toBe("pt-BR");
    const intl = html.props.children.props.children as Wrapper;
    const [providers, updateBar] = intl.props.children as unknown as Wrapper[];
    expect(isValidElement(providers)).toBe(true);
    expect(providers?.props.children).toBe("page");
    expect(updateBar?.type).toBe(UpdateBar);
    expect(updateBar?.props).toEqual({ build: "build-1" });
    expect(metadata.title).toBe("Bom Time");
  });
});
