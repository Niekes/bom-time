import { describe, expect, it } from "vite-plus/test";

import { neighbour, playOrder } from "@/features/music/utils/play-order";

const IDS = ["a", "b", "c", "d", "e"];
// Makes Fisher-Yates always swap with the first slot, for a fixed order
const first = () => 0;

describe("playOrder", () => {
  it("plays the list in order from the start when Shuffle is off", () => {
    expect(playOrder(IDS, "c", false)).toEqual(IDS);
  });

  it("starts with the current video and plays every other one once, at random, when Shuffle is on", () => {
    const order = playOrder(IDS, "c", true, first);

    expect(order[0]).toBe("c");
    expect(order.toSorted()).toEqual(IDS);
    expect(order).toEqual(["c", "b", "d", "e", "a"]);
  });

  it("varies with chance", () => {
    const orders = new Set(Array.from({ length: 50 }, () => playOrder(IDS, "a", true).join("")));

    expect(orders.size).toBeGreaterThan(1);
    for (const order of orders) expect(order[0]).toBe("a");
  });
});

describe("neighbour", () => {
  const order = ["c", "a", "e"];

  it("finds the next and the previous video in the order", () => {
    expect(neighbour(order, "a", 1)).toBe("e");
    expect(neighbour(order, "a", -1)).toBe("c");
  });

  it("finds nothing past either end, so Autoplay stops after the last video", () => {
    expect(neighbour(order, "e", 1)).toBeNull();
    expect(neighbour(order, "c", -1)).toBeNull();
  });

  it("starts at the beginning when the current video is not in the list (gone from Saved Videos)", () => {
    expect(neighbour(order, "x", 1)).toBe("c");
    expect(neighbour(order, "x", -1)).toBeNull();
  });
});
