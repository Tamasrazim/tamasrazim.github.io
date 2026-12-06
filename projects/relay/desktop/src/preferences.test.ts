import { describe, expect, it } from "vitest";
import { DEFAULT_BUBBLE_PREFERENCES, normalizeBubblePreferences } from "./preferences";

describe("bubble preference normalization", () => {
  it("returns safe defaults for missing or non-object input", () => {
    expect(normalizeBubblePreferences(null)).toEqual(DEFAULT_BUBBLE_PREFERENCES);
    expect(normalizeBubblePreferences("bad-data")).toEqual(DEFAULT_BUBBLE_PREFERENCES);
  });

  it("clamps size, tuck ratio, and delay to their supported ranges", () => {
    expect(normalizeBubblePreferences({
      bubbleSizeLogicalPx: 200,
      tuckRatio: 1.2,
      autoTuckEnabled: false,
      autoTuckDelayMs: 9999
    })).toEqual({
      bubbleSizeLogicalPx: 112,
      tuckRatio: 0.9,
      autoTuckEnabled: false,
      autoTuckDelayMs: 3000,
      preferredEdge: "right"
    });

    expect(normalizeBubblePreferences({
      bubbleSizeLogicalPx: 10,
      tuckRatio: 0.1,
      autoTuckEnabled: true,
      autoTuckDelayMs: 10,
      preferredEdge: "left"
    })).toEqual({
      bubbleSizeLogicalPx: 64,
      tuckRatio: 0.5,
      autoTuckEnabled: true,
      autoTuckDelayMs: 300,
      preferredEdge: "left"
    });
  });

  it("replaces invalid numbers without discarding valid preferences", () => {
    expect(normalizeBubblePreferences({
      bubbleSizeLogicalPx: Number.NaN,
      tuckRatio: Number.POSITIVE_INFINITY,
      autoTuckEnabled: false,
      autoTuckDelayMs: Number.NaN,
      preferredEdge: "left"
    })).toEqual({
      ...DEFAULT_BUBBLE_PREFERENCES,
      autoTuckEnabled: false,
      preferredEdge: "left"
    });
  });

  it("defaults an unknown preferred edge to right", () => {
    expect(normalizeBubblePreferences({ preferredEdge: "center" }).preferredEdge).toBe("right");
  });
});
