import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vite-plus/test";

import manifest from "@/app/manifest";

describe("manifest", () => {
  it("installs Bom Time as a standalone app that opens on the home page", () => {
    expect(manifest()).toMatchObject({
      name: "Bom Time",
      display: "standalone",
      start_url: "/dashboard",
    });
  });

  it("points at icons that exist, at the sizes phones require", () => {
    const icons = manifest().icons ?? [];

    expect(icons.map((icon) => icon.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    for (const icon of icons) {
      expect(existsSync(path.join(__dirname, "../../public", icon.src))).toBe(true);
    }
  });
});
