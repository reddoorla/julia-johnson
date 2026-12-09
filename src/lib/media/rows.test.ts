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

  const tablet = { width: 704, gap: 16, floor: 120 };
  // The narrowest item of a line across the tablet's column, as MediaRows
  // draws it.
  const narrowest = (ratios: number[]) =>
    (Math.min(...ratios) * (704 - (ratios.length - 1) * 16)) / ratios.reduce((a, b) => a + b, 0);

  it("pairs like shapes only within half again of each other's ratio", () => {
    // PhotoGrid's own rule: a 16:9 beside a 4:1 panorama is two landscapes,
    // but the 16:9 would get 31% of the line.
    const rule = {
      ...dense,
      phonePairWith: (a: RowItem, b: RowItem) =>
        a.ratio < 1.2 === b.ratio < 1.2 &&
        Math.max(a.ratio, b.ratio) <= 1.5 * Math.min(a.ratio, b.ratio),
    };
    expect(phoneLines(packRows([photo(1.25), photo(2.5)], rule))).toEqual([[0], [1]]);
    expect(phoneLines(packRows([photo(1.5), photo(1.78)], rule))).toEqual([[0, 1]]);
  });

  it("splits a row for a tablet where its narrowest item comes out widest", () => {
    // A 9:16 portrait and four 3:2s: 55px in one line. Evening the sums would
    // break after three (the portrait 106px); breaking after two gives 188.
    const items = [0.5625, 1.5, 1.5, 1.5, 1.5].map((r) => photo(r));
    const rows = packRows(items, { ...dense, maxSum: 9, tablet });
    expect(rows).toHaveLength(1);
    expect(rows[0].split).toBe(2);
    expect(narrowest([0.5625, 1.5])).toBeGreaterThan(120);
    // The phone's lines are the same with or without the split.
    expect(phoneLines(rows)).toEqual(phoneLines(packRows(items, { ...dense, maxSum: 9 })));
  });

  it("leaves a row whole on a tablet when nothing in it is thin, or without the option", () => {
    const landscapes = [1.78, 1.33, 1.78, 1.33].map((r) => photo(r));
    expect(packRows(landscapes, { ...dense, tablet })[0].split).toBeUndefined();
    const thin = [1.5, 0.66, 0.8, 1.5, 1.51].map((r) => photo(r));
    expect(packRows(thin, dense)[0].split).toBeUndefined();
    expect(packRows(thin, { ...dense, tablet })[0].split).toBeDefined();
  });

  it("never leaves a tablet line shorter than a ratio of 1.2", () => {
    // A lone 2:3 on a line of its own would stand 1056px tall at 768.
    const ratios = [0.5625, 0.5625, 0.5625, 0.5625, 0.5625, 2, 0.667];
    const rows = packRows(
      ratios.map((r) => photo(r)),
      { ...dense, balance: true, tablet },
    );
    for (const r of rows)
      if (r.split !== undefined) {
        expect(r.items.slice(0, r.split).reduce((s, p) => s + p.item.ratio, 0)).toBeGreaterThan(
          1.2,
        );
        expect(r.items.slice(r.split).reduce((s, p) => s + p.item.ratio, 0)).toBeGreaterThan(1.2);
      }
  });

  it("balances rows: adidab's twelve photos no longer end on a row half as full", () => {
    // Greedy, the last row held three photos at a sum of 2.97 under rows of
    // 5.97 and 5.52, and stood twice as tall at 1280 (review, round 1).
    const ratios = [1.5, 0.66, 0.8, 1.5, 1.51, 1.25, 1.25, 1.51, 1.51, 0.66, 1.51, 0.8];
    const items = ratios.map((r) => photo(r));
    const greedy = packRows(items, dense).map((r) => r.sum);
    expect(Math.min(...greedy) / Math.max(...greedy)).toBeLessThan(0.6);
    const even = packRows(items, { ...dense, balance: true });
    const sums = even.map((r) => r.sum);
    expect(Math.min(...sums) / Math.max(...sums)).toBeGreaterThan(0.75);
    expect(even.flatMap((r) => r.items.map((p) => p.index))).toEqual(ratios.map((_, i) => i));
  });

  it("balances without leaving a phone a lone portrait it could avoid", () => {
    // ho2k: a landscape and eight portraits. The evenest rows (1+3 | 5) leave
    // two portraits alone on a phone, each about 500px tall at 390; 1+4 | 4
    // pairs every portrait.
    const items = [1.5, ...Array.from({ length: 8 }, () => 0.67)].map((r) => photo(r));
    const rows = packRows(items, { ...dense, balance: true });
    const lone = rows.flatMap((r) => r.lines).filter((l) => l.length === 1 && l[0].item.ratio < 1);
    expect(lone).toEqual([]);
  });

  it("balances within maxSum and maxPerRow, and around a feature", () => {
    const items = [
      ...Array.from({ length: 9 }, () => photo(0.5625)),
      photo(1.5, true),
      ...Array.from({ length: 7 }, () => photo(1.78)),
    ];
    const rows = packRows(items, { ...dense, balance: true });
    for (const r of rows) {
      expect(r.items.length).toBeLessThanOrEqual(6);
      expect(r.sum).toBeLessThanOrEqual(6.4);
    }
    expect(rows.find((r) => r.feature)!.items.map((p) => p.index)).toEqual([9]);
    expect(rows.flatMap((r) => r.items.map((p) => p.index))).toEqual(items.map((_, i) => i));
  });

  it("fills dense rows: twelve landscapes make rows of four, never one alone", () => {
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
