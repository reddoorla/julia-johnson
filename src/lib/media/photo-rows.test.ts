import { describe, expect, it } from "vitest";
import { packRows, type RowItem } from "./rows";
import { PHOTO_FLOOR, photoRowOptions } from "./photo-rows";

// PhotoGrid's own packing, on the photo shapes of her live galleries (read
// from Prismic's dimensions, 2026-12-09).
const pack = (ratios: number[]) =>
  packRows(
    ratios.map((ratio): RowItem => ({ ratio, feature: false })),
    photoRowOptions,
  );
const counts = (ratios: number[]) => pack(ratios).map((r) => r.items.length);
// The narrowest item of a line `width` px wide with 16px gaps.
const narrowest = (ratios: number[], width: number) =>
  (Math.min(...ratios) * (width - (ratios.length - 1) * 16)) / ratios.reduce((a, b) => a + b, 0);

const adidab = [1.5, 0.66, 0.8, 1.5, 1.51, 1.25, 1.25, 1.51, 1.51, 0.66, 1.51, 0.8];
const amazon = [1.78, 1.33, 1.78, 1.33, 1.47, 1.78, 1.78, 1.78, 1.78, 1.78, 1.78, 1.8, 1.33, 1.78];
const ho2k = [1.5, 0.67, 0.67, 0.67, 0.67, 0.67, 0.67, 0.68, 0.67];
const nba = [0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 1.25, 1.25, 1.25, 1.25, 1.25];
// Borderlands' two galleries of several photos.
const borderlands = [
  1.497, 1.497, 1.497, 1.497, 1.498, 1.778, 1.778, 1.497, 0.668, 0.668, 0.668, 0.668, 0.667,
];
const borderlandsNyfw = [0.8, 0.8, 0.8, 0.8, 0.8];

describe("photoRowOptions", () => {
  it("packs adidab in even rows, four a row", () => {
    // Greedy packing gave 5, 4, 3, and the last row stood 393px tall under
    // rows of 190 and 209 at 1280.
    const rows = pack(adidab);
    expect(rows.map((r) => r.items.length)).toEqual([4, 4, 4]);
    const sums = rows.map((r) => r.sum);
    expect(Math.min(...sums) / Math.max(...sums)).toBeGreaterThan(0.75);
  });

  it("packs Amazon's fourteen landscapes in four rows, by width rather than a sum cap", () => {
    // A flat maxSum of 6.4 made five rows (954px became 1445 at 1280).
    expect(counts(amazon)).toHaveLength(4);
  });

  it("refuses a row with a photo under the floor at 1280, or a sum over 7.2", () => {
    const fits = photoRowOptions.rowFits!;
    const r = (xs: number[]) => xs.map((ratio) => ({ ratio, feature: false }));
    const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
    // A 9:16 among three 16:9s: a sum of only 5.9, but the 9:16 is 110px
    // across 1200.
    const thin = [0.5625, 1.78, 1.78, 1.78];
    expect(sum(thin)).toBeLessThan(7.2);
    expect(narrowest(thin, 1200)).toBeLessThan(PHOTO_FLOOR);
    expect(fits(r(thin), sum(thin))).toBe(false);
    // Five 3:2s: wide enough (227px), but a sum of 7.5.
    const long = [1.5, 1.5, 1.5, 1.5, 1.5];
    expect(narrowest(long, 1200)).toBeGreaterThan(PHOTO_FLOOR);
    expect(fits(r(long), sum(long))).toBe(false);
    expect(fits(r([1.78, 1.78, 1.78, 1.78]), 7.12)).toBe(true);
  });

  it("leaves ho2k's phone no lone portrait", () => {
    const lone = pack(ho2k)
      .flatMap((r) => r.lines)
      .filter((l) => l.length === 1 && l[0].item.ratio < 1.2);
    expect(lone).toEqual([]);
  });

  it("keeps every live gallery's photos at the floor at 1280, and in each tablet tier", () => {
    for (const ratios of [adidab, amazon, ho2k, nba, borderlands, borderlandsNyfw]) {
      const rows = pack(ratios);
      for (const row of rows) {
        const rs = row.items.map((p) => p.item.ratio);
        if (rs.length > 1) expect(narrowest(rs, 1200)).toBeGreaterThanOrEqual(PHOTO_FLOOR);
      }
      photoRowOptions.tablets!.forEach((t, tier) => {
        const tierRows: number[][] = [];
        for (const p of rows.flatMap((r) => r.items)) {
          if (p.tiers[tier].start) tierRows.push([]);
          tierRows.at(-1)!.push(p.item.ratio);
        }
        for (const r of tierRows)
          if (r.length > 1)
            expect(narrowest(r, t.width), `tier ${tier}: ${r}`).toBeGreaterThanOrEqual(PHOTO_FLOOR);
      });
    }
  });

  it("never gives a phone photo less than a third of a 390 screen", () => {
    // With a classic scrollbar a 390 phone's line is 335px, less a 12px gap:
    // 323px shared by the pair. Pairs at exactly 1.5x (2:3 and 1:1, 4:3 and
    // 2:1) came out 129px.
    const shapes = [0.5625, 0.667, 0.8, 1, 1.25, 4 / 3, 1.5, 1.78, 2, 2.35];
    let pairs = 0;
    for (const a of shapes)
      for (const b of shapes)
        for (const c of shapes)
          for (const line of pack([a, b, c, a]).flatMap((r) => r.lines))
            if (line.length === 2) {
              pairs++;
              const [x, y] = line.map((p) => p.item.ratio);
              expect((323 * Math.min(x, y)) / (x + y), `${x} beside ${y}`).toBeGreaterThan(130);
            }
    expect(pairs).toBeGreaterThan(100);
  });

  it("pairs like shapes only on a phone: a 1:1 and a 5:4 get a line each", () => {
    // Within 1.45x of each other, but the square counts as a portrait (under
    // 1.2) and the 5:4 as a landscape. Two 5:4s, the control, share a line.
    const lines = (ratios: number[]) => pack(ratios).flatMap((r) => r.lines.map((l) => l.length));
    expect(lines([1.25, 1.25])).toEqual([2]);
    expect(lines([1, 1.25])).toEqual([1, 1]);
  });
});
