import { describe, expect, it } from "vitest";
import { packRows, ratioOf, type RowItem } from "./rows";

const photo = (ratio: number, feature = false): RowItem => ({ ratio, feature });
const opts = {
  maxPerRow: 4,
  targets: [2, 3],
  maxSum: 3.8,
  phonePair: (p: RowItem) => p.ratio < 1.2,
};
const shape = (rows: ReturnType<typeof packRows<RowItem>>) =>
  rows.map((r) => r.items.map((p) => p.index));

describe("ratioOf", () => {
  it("is width over height", () => {
    expect(ratioOf(1080, 1920)).toBeCloseTo(0.5625);
    expect(ratioOf(1920, 1080)).toBeCloseTo(1.7778);
  });
  it("falls back when a dimension is missing", () => {
    expect(ratioOf(null, 1080)).toBeCloseTo(16 / 9);
    expect(ratioOf(0, 0, 1)).toBe(1);
  });
  it("clamps a sliver and a panorama", () => {
    expect(ratioOf(10, 1000)).toBe(0.25);
    expect(ratioOf(9000, 1000)).toBe(4);
  });
});

describe("packRows", () => {
  it("keeps every item, once, in its order", () => {
    const items = [1.5, 0.66, 0.8, 1.5, 1.51, 1.25, 1.25, 1.51, 1.51, 0.66, 1.51, 0.8].map((r) =>
      photo(r),
    );
    const rows = packRows(items, opts);
    expect(rows.flatMap((r) => r.items.map((p) => p.index))).toEqual(items.map((_, i) => i));
  });

  it("gives a feature a row of its own", () => {
    const rows = packRows([photo(1.5, true), photo(0.8), photo(0.8), photo(0.8)], opts);
    expect(shape(rows)[0]).toEqual([0]);
    expect(rows[0].feature).toBe(true);
  });

  it("closes a row at its target, taking turns between the targets", () => {
    // Portraits: three reach 2.4 (target 2), then four reach 3.2 (target 3).
    const rows = packRows(
      Array.from({ length: 14 }, () => photo(0.8)),
      opts,
    );
    expect(rows.map((r) => r.items.length)).toEqual([3, 4, 3, 4]);
  });

  it("never lets a row pass the maximum sum", () => {
    const rows = packRows(
      Array.from({ length: 9 }, () => photo(1.78)),
      {
        ...opts,
        targets: [9],
      },
    );
    for (const r of rows) expect(r.sum).toBeLessThanOrEqual(3.8);
  });

  it("folds a short last row into the one before when it fits", () => {
    // Two landscapes close a row at 3.0; a lone portrait after them would sit
    // alone, so it joins them.
    const rows = packRows([photo(1.5), photo(1.5), photo(1.5), photo(0.6)], {
      ...opts,
      targets: [2],
    });
    expect(shape(rows)).toEqual([
      [0, 1],
      [2, 3],
    ]);
  });

  it("leaves a short last row alone when joining would make the row too thin", () => {
    // WWE 2K: seven landscapes and one portrait. The portrait keeps its height.
    const ls = Array.from({ length: 7 }, (_, i) => photo(1.78, i === 0));
    const rows = packRows([...ls, photo(0.5625)], { ...opts, maxPerRow: 3, targets: [2] });
    expect(shape(rows)).toEqual([[0], [1, 2], [3, 4], [5, 6], [7]]);
  });

  it("evens out a lone last item that cannot join a full row", () => {
    // Borderlands' five NYFW portraits: four fill a row, and the fifth would
    // sit alone (Squarespace's orphan). The rows become three and two.
    const rows = packRows(
      Array.from({ length: 5 }, () => photo(0.8)),
      {
        ...opts,
        maxPerRow: 4,
        targets: [2.8],
      },
    );
    expect(shape(rows)).toEqual([
      [0, 1, 2],
      [3, 4],
    ]);
  });

  // PhotoGrid's own options (review round 1 found a lone landscape survived).
  const gallery = { maxPerRow: 4, targets: [2.8, 4.2], maxSum: 4.6, phonePair: opts.phonePair };

  it("leaves no lone landscape at the end: seven 3:2 photos after a feature", () => {
    const rows = packRows(
      [photo(1.5, true), ...Array.from({ length: 6 }, () => photo(1.5))],
      gallery,
    );
    expect(rows.at(-1)!.items.length).toBeGreaterThan(1);
  });

  it("evens out four and one when the one is a landscape", () => {
    const ratios = [0.667, 1.5, 0.8, 1.5, 1.5, 0.667, 0.667, 1.5];
    const rows = packRows(
      ratios.map((r) => photo(r)),
      gallery,
    );
    expect(rows.every((r) => r.items.length > 1)).toBe(true);
  });

  it("leaves no lone photo just before an editor's feature", () => {
    const rows = packRows([photo(1.5), photo(1.5), photo(1.5), photo(1.5, true)], gallery);
    expect(rows.filter((r) => !r.feature).every((r) => r.items.length > 1)).toBe(true);
  });

  it("lets a lone landscape join two others, a little past maxSum", () => {
    const rows = packRows([photo(1.78), photo(1.5), photo(1.78)], { ...gallery, targets: [2.8] });
    expect(shape(rows)).toEqual([[0, 1, 2]]);
  });

  it("lets a slice widen the allowance: a portrait and four landscapes end on three", () => {
    // VideoGrid's story rows: PLLLL once gave PL | LL | L.
    const story = { maxPerRow: 3, targets: [2], maxSum: 3.8, phonePair: () => false };
    const items = [photo(0.5625), ...Array.from({ length: 4 }, () => photo(16 / 9))];
    expect(shape(packRows(items, { ...story, loneSlack: 1.45 })).at(-1)!.length).toBe(3);
  });

  it("leads a phone row with its odd one out, so the row ends on a pair", () => {
    const rows = packRows([photo(0.8), photo(0.8), photo(0.8)], { ...opts, targets: [9] });
    expect(rows[0].lines.map((l) => l.map((p) => p.index))).toEqual([[0], [1, 2]]);
  });

  it("pairs from a row's start when asked", () => {
    const rows = packRows([photo(0.8), photo(0.8), photo(0.8)], {
      ...opts,
      targets: [9],
      pairFrom: "start",
    });
    expect(rows[0].lines.map((l) => l.map((p) => p.index))).toEqual([[0, 1], [2]]);
  });

  it("pairs portraits on a phone and gives landscapes and features their own line", () => {
    const rows = packRows([photo(0.8, true), photo(0.8), photo(0.8), photo(1.5), photo(0.8)], {
      ...opts,
      targets: [9],
    });
    const solo = rows.flatMap((r) => r.items.map((p) => p.solo));
    expect(solo).toEqual([true, false, false, true, true]);
    const lines = rows.flatMap((r) => r.lines.map((l) => l.map((p) => p.index)));
    expect(lines).toEqual([[0], [1, 2], [3], [4]]);
  });

  // PhotoGrid's dense rows (option C, 2026-12-08). Its prototype paired any
  // two neighbours on a phone, and a portrait beside a landscape came out
  // 100px wide at 390.
  const dense = {
    maxPerRow: 6,
    targets: [5.2, 6],
    maxSum: 6.4,
    phonePair: () => true,
    phonePairWith: (a: RowItem, b: RowItem) => a.ratio < 1.2 === b.ratio < 1.2,
  };
  const phoneLines = (rows: ReturnType<typeof packRows<RowItem>>) =>
    rows.flatMap((r) => r.lines.map((l) => l.map((p) => p.index)));

  it("pairs only like shapes on a phone when a pair rule is given", () => {
    const rows = packRows(
      [0.8, 1.5, 1.5, 0.8, 0.8, 1.5].map((r) => photo(r)),
      dense,
    );
    for (const line of phoneLines(rows))
      if (line.length === 2) {
        const [a, b] = line.map((i) => [0.8, 1.5, 1.5, 0.8, 0.8, 1.5][i] < 1.2);
        expect(a).toBe(b);
      }
    expect(phoneLines(rows).some((l) => l.length === 2)).toBe(true);
  });

  it("pairs any two that may pair when no pair rule is given", () => {
    const { phonePairWith: _, ...anyTwo } = dense;
    const rows = packRows([photo(0.8), photo(1.5)], anyTwo);
    expect(phoneLines(rows)).toEqual([[0, 1]]);
  });

  it("splits a row in two balanced halves for a tablet when asked, and only then", () => {
    const items = [1.5, 0.66, 0.8, 1.5, 1.51].map((r) => photo(r));
    expect(packRows(items, dense)[0].split).toBeUndefined();
    const split = packRows(items, { ...dense, halve: () => true });
    // 2.96 against 3.01: the closest the two sums can be.
    expect(split[0].split).toBe(3);
    // The phone's lines are the same with or without the split.
    expect(phoneLines(split)).toEqual(phoneLines(packRows(items, dense)));
  });

  it("never splits a feature", () => {
    const rows = packRows([photo(1.5, true)], { ...dense, halve: () => true });
    expect(rows[0].split).toBeUndefined();
  });

  it("fills dense rows: twelve landscapes make rows of three and four, never one alone", () => {
    const rows = packRows(
      Array.from({ length: 12 }, () => photo(1.5)),
      dense,
    );
    for (const r of rows) {
      expect(r.items.length).toBeGreaterThanOrEqual(3);
      expect(r.sum).toBeLessThanOrEqual(6.4);
    }
  });
});
