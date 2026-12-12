import { readFileSync } from "node:fs";
import path from "node:path";

import { isValidElement, type ReactElement } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("@/app/globals.css", () => ({}));
vi.mock("next-intl/server", () => ({ getLocale: () => Promise.resolve("pt-BR") }));
const { mockTheme } = vi.hoisted(() => ({ mockTheme: { value: undefined as string | undefined } }));
vi.mock("next/headers", () => ({
  cookies: () => Promise.resolve({ get: () => (mockTheme.value ? mockTheme : undefined) }),
}));
// next/font only works under Next's compiler
vi.mock("next/font/google", () => ({
  Geist: () => ({ variable: "geist-sans" }),
  Geist_Mono: () => ({ variable: "geist-mono" }),
}));

const { default: RootLayout, generateViewport, metadata } = await import("@/app/layout");
const { AppRoot } = await import("@/components/app-root");
const { UpdateBar } = await import("@/features/update/components/update-bar");
const { PlayingProvider } = await import("@/features/music/components/playing");

type Wrapper = ReactElement<{ children: Wrapper | string }>;

describe("RootLayout", () => {
  vi.stubEnv("NEXT_DEPLOYMENT_ID", "build-1");

  it("wraps everything in the Konsta app, then the page in the messages, providers and Playing, with the Update bar, inside a document in the user's language", async () => {
    const html = (await RootLayout({ children: "page" })) as ReactElement<{
      lang: string;
      className: string;
      children: [Wrapper, Wrapper];
    }>;

    expect(html.props.lang).toBe("pt-BR");
    expect(html.props.className).toBe("geist-sans geist-mono");
    const [head, body] = html.props.children;
    // The photo frame has no globalThis, which every chunk reads as it loads (docs/adr/0038)
    expect(JSON.stringify(head.props.children)).toContain("window.globalThis=window");
    const root = body.props.children as Wrapper;
    expect(root.type).toBe(AppRoot);
    const intl = root.props.children as Wrapper;
    const [providers, updateBar] = intl.props.children as unknown as Wrapper[];
    expect(isValidElement(providers)).toBe(true);
    const playing = providers?.props.children as Wrapper;
    expect(playing.type).toBe(PlayingProvider);
    expect(playing.props.children).toBe("page");
    expect(updateBar?.type).toBe(UpdateBar);
    expect(updateBar?.props).toEqual({ build: "build-1" });
    expect(metadata.title).toBe("Bom Time");
  });

  it("renders the user's Theme into the color-scheme meta, both schemes without a choice", async () => {
    expect((await generateViewport()).colorScheme).toBe("light dark");
    mockTheme.value = "dark";
    expect((await generateViewport()).colorScheme).toBe("dark");
  });

  it("gives each iOS device a start screen of its exact pixel size", () => {
    const images = metadata.appleWebApp as {
      statusBarStyle: string;
      startupImage: { url: string; media: string }[];
    };
    expect(images.statusBarStyle).toBe("black-translucent");

    // iOS only shows startup images with the legacy tag, which Next no longer renders itself
    expect(metadata.other).toEqual({ "apple-mobile-web-app-capable": "yes" });

    expect(images.startupImage).toContainEqual({
      url: "/splash/1179x2556.png",
      media:
        "(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
    });
    for (const { url, media } of images.startupImage) {
      const [width = 0, height = 0, ratio = 0] = (media.match(/\d+/g) ?? []).map(Number);
      const png = readFileSync(path.join(__dirname, "../../public", url));
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([width * ratio, height * ratio]);
    }
  });
});
