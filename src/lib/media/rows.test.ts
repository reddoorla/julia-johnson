import { describe, expect, it } from "vitest";
import { packRows, ratioOf, rowSizes, type Placed, type Row, type RowItem } from "./rows";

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
    // Five portraits under the options before option C: four fill a row, and
    // the fifth would sit alone (Squarespace's orphan, on Borderlands' NYFW
    // gallery). The rows become three and two.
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

  // PhotoGrid's options before option C (review round 1 found a lone
  // landscape survived); its options now are tested in photo-rows.test.ts.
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

  // The options PhotoGrid's dense rows brought (option C, 2026-12-08), each
  // on its own. PhotoGrid's real settings are pinned in photo-rows.test.ts.
  const dense = {
    maxPerRow: 6,
    targets: [5.2, 6],
    maxSum: 6.4,
    phonePair: () => true,
    phonePairWith: (a: RowItem, b: RowItem) => a.ratio < 1.2 === b.ratio < 1.2,
  };
  const phoneLines = (rows: ReturnType<typeof packRows<RowItem>>) =>
    rows.flatMap((r) => r.lines.map((l) => l.map((p) => p.index)));
  const tablet = { width: 704, gap: 16, floor: 120, target: 5.6 };
  // A tier's rows, as the item indices each one holds, from the start marks.
  const tierRows = (rows: ReturnType<typeof packRows<RowItem>>, tier: number) => {
    const out: number[][] = [];
    for (const p of rows.flatMap((r) => r.items)) {
      if (p.tiers[tier].start) out.push([]);
      out.at(-1)!.push(p.index);
    }
    return out;
  };
  const narrowest = (ratios: number[], width: number) =>
    (Math.min(...ratios) * (width - (ratios.length - 1) * 16)) / ratios.reduce((a, b) => a + b, 0);

  it("pairs only like shapes on a phone when a pair rule is given", () => {
    // Its prototype paired any two neighbours, and a portrait beside a
    // landscape came out 100px wide at 390.
    const ratios = [0.8, 1.5, 1.5, 0.8, 0.8, 1.5];
    const rows = packRows(
      ratios.map((r) => photo(r)),
      dense,
    );
    const pairs = phoneLines(rows).filter((l) => l.length === 2);
    expect(pairs.length).toBeGreaterThan(0);
    for (const [a, b] of pairs) expect(ratios[a] < 1.2).toBe(ratios[b] < 1.2);
  });

  it("pairs any two that may pair when no pair rule is given", () => {
    const { phonePairWith: _, ...anyTwo } = dense;
    expect(phoneLines(packRows([photo(0.8), photo(1.5)], anyTwo))).toEqual([[0, 1]]);
  });

  it("packs a tablet tier again from the gallery's own items, rows apart", () => {
    // nba-2k-mart: six 4:5s then five 5:4s, two rows at 1280. Halving those
    // rows at 768 gave lines of 274, 274 and 100px; packed again, the tier's
    // rows are even and every photo stays at the floor.
    const ratios = [
      ...Array.from({ length: 6 }, () => 0.8),
      ...Array.from({ length: 5 }, () => 1.25),
    ];
    const items = ratios.map((r) => photo(r));
    const rows = packRows(items, { ...dense, balance: true, tablets: [tablet] });
    const tier = tierRows(rows, 0);
    expect(tier.flat()).toEqual(ratios.map((_, i) => i));
    expect(tier.length).toBe(3);
    for (const r of tier)
      expect(
        narrowest(
          r.map((i) => ratios[i]),
          704,
        ),
      ).toBeGreaterThanOrEqual(120);
    const sums = tier.map((r) => r.reduce((a, i) => a + ratios[i], 0));
    expect(Math.min(...sums) / Math.max(...sums)).toBeGreaterThan(0.75);
    // Each item carries its tier row's sum, for `sizes`.
    for (const r of tier)
      for (const i of r)
        expect(rows.flatMap((x) => x.items)[i].tiers[0].sum).toBeCloseTo(
          r.reduce((a, k) => a + ratios[k], 0),
        );
    // The phone's lines and the wide screen's rows are the same without it.
    const plain = packRows(items, { ...dense, balance: true });
    expect(phoneLines(rows)).toEqual(phoneLines(plain));
    expect(rows.map((r) => r.items.length)).toEqual(plain.map((r) => r.items.length));
  });

  it("gives a feature a tablet row of its own, and marks nothing without tiers", () => {
    const items = [photo(1.5), photo(1.5), photo(1.5, true), photo(1.5), photo(1.5)];
    const rows = packRows(items, { ...dense, balance: true, tablets: [tablet] });
    expect(tierRows(rows, 0)).toEqual([[0, 1], [2], [3, 4]]);
    expect(packRows(items, dense)[0].items[0].tiers).toEqual([]);
  });

  it("packs each tier on its own column and target", () => {
    // Twelve 4:5s sum to 9.6, two rows at 5.6: six across 688 would be 101px,
    // so that tier takes three rows of four (160px); six across 944 are 144px.
    const ratios = Array.from({ length: 12 }, () => 0.8);
    const rows = packRows(
      ratios.map((r) => photo(r)),
      {
        ...dense,
        balance: true,
        tablets: [
          { ...tablet, width: 688 },
          { ...tablet, width: 944 },
        ],
      },
    );
    expect(tierRows(rows, 0).map((r) => r.length)).toEqual([4, 4, 4]);
    expect(tierRows(rows, 1).map((r) => r.length)).toEqual([6, 6]);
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
    // two portraits alone on a phone, each about 500px tall at 390; the
    // weight picks rows that pair every portrait.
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

  it("never drops an item when the row count would pass the item count", () => {
    // Two panoramas against a target of 2: four rows for two items.
    const rows = packRows([photo(4), photo(4)], { ...dense, targets: [2], balance: true });
    expect(rows.flatMap((r) => r.items.map((p) => p.index))).toEqual([0, 1]);
  });

  it("fills dense rows greedily: twelve 3:2s make rows of four", () => {
    const rows = packRows(
      Array.from({ length: 12 }, () => photo(1.5)),
      dense,
    );
    expect(rows.map((r) => r.items.length)).toEqual([4, 4, 4]);
  });
});

describe("rowSizes", () => {
  // Rows built by hand, so each case names exactly the layout it measures.
  const place = (ratio: number, index = 0, tiers: Placed<RowItem>["tiers"] = []) => ({
    item: photo(ratio),
    index,
    solo: false,
    tiers,
  });
  const rowOf = (items: Placed<RowItem>[], lines = items.map((p) => [p])): Row<RowItem> => ({
    items,
    lines,
    sum: items.reduce((s, p) => s + p.item.ratio, 0),
    feature: false,
  });
  // The entries, widest screen first, split on the commas outside min(…),
  // each without its media condition.
  const entries = (sizes: string) =>
    sizes.split(/, (?![^(]*\))/).map((e) => e.replace(/^\(min-width: \d+px\) /, ""));
  // The share each entry claims, as a number: [px, vw, vw, vw].
  const claims = (sizes: string) => entries(sizes).map((e) => Number(/^(\d+)(px|vw)$/.exec(e)![1]));

  it("never claims less on a wider screen: the 1280 claim covers 1024 at its own share", () => {
    const lone = place(16 / 9);
    const pair = [place(16 / 9, 0), place(16 / 9, 1)];
    for (const [p, r] of [
      [lone, rowOf([lone])],
      [pair[0], rowOf(pair)],
    ] as const) {
      const [wide, at1024, at768] = claims(rowSizes(p, r));
      expect(wide).toBeGreaterThanOrEqual((at1024 / 100) * 1024);
      expect((at1024 / 100) * 1024).toBeGreaterThanOrEqual((at768 / 100) * 768);
    }
  });

  it("gives each of two equal items half of what one alone claims, at every width", () => {
    const lone = place(1.5);
    const pair = [place(1.5, 0), place(1.5, 1)];
    const alone = claims(rowSizes(lone, rowOf([lone])));
    const half = claims(rowSizes(pair[0], rowOf(pair, [pair])));
    alone.forEach((a, i) => {
      expect(half[i]).toBeGreaterThanOrEqual(a / 2);
      expect(half[i]).toBeLessThanOrEqual(a / 2 + 1);
    });
  });

  it("never claims less than an item's share of its row", () => {
    // 1 of a row summing 3: a third of what a lone item gets, a fraction.
    const lone = place(1);
    const row = [place(1, 0), place(2, 1)];
    const alone = claims(rowSizes(lone, rowOf([lone])));
    const share = claims(rowSizes(row[0], rowOf(row, [row])));
    alone.forEach((a, i) => expect(share[i]).toBeGreaterThanOrEqual(a / 3));
  });

  it("on a phone, claims its own line, not the wide row it shares", () => {
    const lone = place(1.5);
    const pair = [place(1.5, 0), place(1.5, 1)];
    const alone = claims(rowSizes(lone, rowOf([lone])));
    // The default rowOf puts each item on a line of its own.
    const split = claims(rowSizes(pair[0], rowOf(pair)));
    expect(split[3]).toBe(alone[3]);
  });

  it("claims an item's tablet-tier share where the tier rows differ from the wide row", () => {
    const p = place(1, 0, [
      { start: true, sum: 2 },
      { start: true, sum: 4 },
    ]);
    const [, at1024, at768] = claims(rowSizes(p, rowOf([p, place(1, 1), place(1, 2)])));
    expect(at1024).toBe(Math.ceil(100 / 4));
    expect(at768).toBe(Math.ceil(100 / 2));
  });

  it("with a cap, clamps every entry to the width a capped item stands at", () => {
    // 2/3 at 80vh is 53.33vh: the clamp must not round below it.
    const portrait = place(2 / 3);
    const r = rowOf([portrait]);
    const capped = entries(rowSizes(portrait, r, { capVh: 80 }));
    expect(capped).toHaveLength(4);
    for (const e of capped) {
      const vh = Number(/^min\(\d+(?:px|vw), (\d+)vh\)$/.exec(e)?.[1]);
      expect(vh).toBeGreaterThanOrEqual(80 * (2 / 3));
      expect(vh).toBeLessThan(80 * (2 / 3) + 1);
    }
    expect(rowSizes(portrait, r)).not.toContain("min(");
  });

  // #156: a 16:9 poster on a 9:16 Short, `object-cover`, is drawn at the
  // frame's height, so 3.16 times the frame's width.
  it("scales every entry, cap included, to a picture wider than its frame", () => {
    const short = place(9 / 16);
    const r = rowOf([short]);
    const wider = 16 / 9 / (9 / 16);
    // Each entry is min(<width>, <cap>vh): both numbers, without the media condition.
    const numbers = (sizes: string) =>
      entries(sizes).flatMap((e) => [...e.matchAll(/\d+/g)].map(Number));
    const frame = numbers(rowSizes(short, r, { capVh: 80 }));
    const drawn = numbers(rowSizes(short, r, { capVh: 80, imageRatio: 16 / 9 }));
    expect(frame).toHaveLength(8);
    expect(drawn).toHaveLength(frame.length);
    drawn.forEach((d, i) => {
      expect(d).toBeGreaterThan((frame[i] - 1) * wider);
      expect(d).toBeLessThanOrEqual(Math.ceil(frame[i] * wider));
    });
  });

  it("claims the frame for a picture no wider than it", () => {
    const wide = place(16 / 9);
    const r = rowOf([wide]);
    const frame = rowSizes(wide, r, { capVh: 80 });
    expect(rowSizes(wide, r, { capVh: 80, imageRatio: 9 / 16 })).toBe(frame);
    expect(rowSizes(wide, r, { capVh: 80, imageRatio: 16 / 9 })).toBe(frame);
  });
});
