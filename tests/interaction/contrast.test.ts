import { describe, expect, it } from "vitest";
import { hex, over, ratio, type Rgba } from "./contrast";

// The shared contrast helper's known answers (reddoorla/julia-johnson#64).
const white: Rgba = [255, 255, 255, 1];
const black: Rgba = [0, 0, 0, 1];

describe("contrast helper", () => {
  it("known good: black on white is 21:1, #767676 on white just passes 4.5:1", () => {
    expect(ratio(black, white)).toBeCloseTo(21, 5);
    expect(ratio(white, black)).toBeCloseTo(21, 5);
    const grey: Rgba = [0x76, 0x76, 0x76, 1];
    expect(ratio(grey, white)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(grey, white)).toBeLessThan(4.6);
  });

  it("composites a translucent colour onto its ground, keeping alpha", () => {
    // Black at 40% on white reads as #999: the carousel dots' round-1 case
    // (`bg-ink/40` on Day's white), 2.85:1, not black's 21:1.
    const dot = over([0, 0, 0, 0.4], white);
    expect(dot).toEqual([153, 153, 153, 1]);
    expect(ratio(dot, white)).toBeCloseTo(2.85, 2);
    // Translucent over translucent stays translucent, until it meets an
    // opaque ground.
    const veil = over([0, 0, 0, 0.5], [255, 255, 255, 0.5]);
    expect(veil[3]).toBeCloseTo(0.75, 5);
    expect(over(veil, black)[3]).toBe(1);
  });

  it("known bad: refuses to measure a colour that is still translucent", () => {
    // #63's first draft read a translucent colour as opaque and passed.
    expect(() => ratio([0, 0, 0, 0.4], white)).toThrow(/translucent/);
    expect(() => ratio(white, [0, 0, 0, 0])).toThrow(/translucent/);
  });

  it("reads a hex token, short or long, and refuses anything else", () => {
    expect(hex("#0f8")).toEqual([0, 255, 136, 1]);
    expect(hex("#767676")).toEqual([0x76, 0x76, 0x76, 1]);
    for (const bad of ["white", "#0f88", "rgb(0 0 0)"]) expect(() => hex(bad)).toThrow(/hex/);
  });
});
