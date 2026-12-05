import { describe, expect, it } from "vite-plus/test";

import DashboardLayout, { metadata as dashboardMetadata } from "@/app/dashboard/layout";
import MusicLayout, { metadata } from "@/app/music/layout";

describe("MusicLayout", () => {
  it("is the dashboard's signed-in shell, hidden from search engines", () => {
    expect(MusicLayout).toBe(DashboardLayout);
    expect(metadata).toBe(dashboardMetadata);
  });
});
