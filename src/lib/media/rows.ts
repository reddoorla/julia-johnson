// Justified rows for photos and videos: each item keeps its own shape, and the
// items in a row share one height. A row's items get widths in proportion to
// their aspect ratios (width / height), so nothing is cropped or letterboxed.
//
// The rows are decided here, on the server, so the layout needs no JavaScript
// in the browser: MediaRows.svelte turns each ratio into `flex-grow`, which
// gives every item in a row the same height exactly (flex-basis 0 shares the
// free width in proportion to the ratios).

export interface RowItem {
  /** Width over height. */
  ratio: number;
  /** Takes a row of its own. */
  feature: boolean;
}

export interface Placed<T> {
  item: T;
  /** The item's position in the input, for the viewer and the keyed each. */
  index: number;
  /** Takes a line of its own on a phone, rather than sharing one. */
  solo: boolean;
  /**
   * Per `tablets` tier: whether a row starts at this item in that tier's
   * widths, and that row's sum. Empty without the option.
   */
  tiers: { start: boolean; sum: number }[];
}

export interface Row<T> {
  items: Placed<T>[];
  /** The row as a phone shows it: lines of one item, or of a pair. */
  lines: Placed<T>[][];
  /** The sum of the row's ratios: the row's width over its height. */
  sum: number;
  feature: boolean;
}

export interface PackOptions<T> {
  /** At most this many items share a row on a wide screen. */
  maxPerRow: number;
  /**
   * A row closes once its ratios add up to the target. The targets take turns,
   * so a gallery alternates fuller and roomier rows.
   */
  targets: number[];
  /** A row never grows past this sum: past it, its items get too short. */
  maxSum: number;
  /**
   * A lone landscape may fold into the row before, rather than be left alone,
   * while that row stays within loneSlack × maxSum (1.25 unless given).
   */
  loneSlack?: number;
  /**
   * Phones pair from each row's end (the default), so an odd one out leads its
   * row; or from its start, for rows of one shape where the end can't be tall.
   */
  pairFrom?: "start" | "end";
  /** Whether an item may share a line on a phone at all. */
  phonePair: (item: T) => boolean;
  /**
   * Whether two neighbours that each may pair suit each other: a portrait
   * beside a landscape gets thin. Any two may, unless given.
   */
  phonePairWith?: (a: T, b: T) => boolean;
  /**
   * Pack each run of items between features into rows of even sums (a
   * linear partition), rather than closing rows greedily at the targets: a
   * greedy pass left a dense gallery's last row twice as tall as the rest.
   * The row count starts at the run's sum over the targets' mean, rounded (at
   * most one row an item), and grows until the rows fit: no row passes
   * maxPerRow, nor maxSum (or `rowFits`, when given). ho2k's nine photos round
   * to one row and pack in two. targets alternate only without it.
   */
  balance?: boolean;
  /**
   * With `balance`, whether these items may share a row, in place of maxSum
   * (a sum says little: four 16:9s at 7.1 are wide enough, while one portrait
   * among them would be thin). A row of one always fits.
   */
  rowFits?: (items: T[], sum: number) => boolean;
  /**
   * Tablet tiers (MediaRows: the first from 768 to 1023px, the second from
   * 1024 to 1279px). In each, the whole run of items is packed again, in
   * balanced rows aiming at `target` across a `width` px column, none with an
   * item under `floor` px unless it stands alone. A wide screen's rows, cut
   * into halves, left lines of 100 and 311px side by side at 768. No tiers
   * unless given.
   */
  tablets?: { width: number; gap: number; floor: number; target: number }[];
  /** Below this ratio an item counts as a portrait (for phone lines). */
  portraitBelow?: number;
}

/** A ratio from a width and height, or the fallback when either is missing. */
export function ratioOf(width?: number | null, height?: number | null, fallback = 16 / 9) {
  if (!width || !height || width <= 0 || height <= 0) return fallback;
  // A sliver or a panorama would make its whole row unusable.
  return Math.min(4, Math.max(0.25, width / height));
}

const total = <T extends RowItem>(items: Placed<T>[]) =>
  items.reduce((s, p) => s + p.item.ratio, 0);

export function packRows<T extends RowItem>(items: T[], o: PackOptions<T>): Row<T>[] {
  const rows: Row<T>[] = [];
  let current: Placed<T>[] = [];
  let turn = 0;
  const target = () => o.targets[turn % o.targets.length];
  const flush = () => {
    if (!current.length) return;
    rows.push({ items: current, lines: [], sum: total(current), feature: false });
    current = [];
    turn++;
  };

  // The open row is about to close for good (a feature follows, or the items
  // end). A lone item, or a short row, would read as left behind, so it joins
  // the row before when that fits, or else borrows from it until the two are
  // even (four and one become three and two). A lone landscape may join a
  // row up to `loneSlack` times maxSum (two landscapes and one: a row a little
  // shorter, rather than one left behind). A lone portrait gets no such
  // allowance: it joins only within maxSum, or borrows, and otherwise stands
  // alone at the cap rather than shrinking beside two landscapes.
  const settle = () => {
    const prev = rows.at(-1);
    const lone = current.length === 1 && current[0].item.ratio > 1;
    const short = current.length === 1 || total(current) < target() / 2;
    if (!current.length || !short || !prev || prev.feature) return flush();
    if (
      prev.items.length + current.length <= o.maxPerRow &&
      prev.sum + total(current) <= o.maxSum * (lone ? (o.loneSlack ?? 1.25) : 1)
    ) {
      prev.items.push(...current);
      prev.sum = total(prev.items);
      current = [];
      return;
    }
    while (
      prev.items.length > current.length + 1 &&
      total(current) + prev.items.at(-1)!.item.ratio <= o.maxSum
    )
      current.unshift(prev.items.pop()!);
    prev.sum = total(prev.items);
    flush();
  };

  // Phones: two neighbours that may pair, and suit each other, share a line;
  // anything else, and every feature, takes a line of its own.
  // Pairing runs from the row's end by default, so an odd one out leads its
  // row and a gallery ends on a pair, not on one tall photo. With
  // pairFrom "start" an odd one out ends its row instead (the video wall).
  const fromEnd = (o.pairFrom ?? "end") === "end";
  const phoneLines = (items: Placed<T>[], feature: boolean) => {
    const list = fromEnd ? [...items].reverse() : items;
    const lines: Placed<T>[][] = [];
    for (let i = 0; i < list.length; i++) {
      const next = list[i + 1];
      if (
        !feature &&
        next &&
        o.phonePair(list[i].item) &&
        o.phonePair(next.item) &&
        (o.phonePairWith?.(list[i].item, next.item) ?? true)
      ) {
        lines.push(fromEnd ? [next, list[i]] : [list[i], next]);
        i++;
      } else lines.push([list[i]]);
    }
    return fromEnd ? lines.reverse() : lines;
  };

  // Balanced: the partition of a run into k rows whose sums stray least from
  // the run's sum over k, by dynamic programming over the break points. k
  // starts at the run's sum over `mean`, rounded, and grows until the rows
  // fit; `weigh` adds a cost of its own to a row.
  const cutRun = (
    run: Placed<T>[],
    mean: number,
    fits: (items: Placed<T>[], sum: number) => boolean,
    weigh: (items: Placed<T>[]) => number = () => 0,
  ): Placed<T>[][] => {
    const n = run.length;
    if (!n) return [];
    const pre = [0];
    for (const p of run) pre.push(pre.at(-1)! + p.item.ratio);
    const sumOf = (a: number, b: number) => pre[b] - pre[a];
    const ok = (a: number, b: number) =>
      b - a <= o.maxPerRow && (b - a === 1 || fits(run.slice(a, b), sumOf(a, b)));
    for (let k = Math.min(n, Math.max(1, Math.round(pre[n] / mean))); k <= n; k++) {
      const ideal = pre[n] / k;
      // cost[j][i]: the best j rows over the first i items; from[j][i]: where
      // the last of them starts.
      const cost = Array.from({ length: k + 1 }, () => Array(n + 1).fill(Infinity));
      const from = Array.from({ length: k + 1 }, () => Array(n + 1).fill(0));
      cost[0][0] = 0;
      for (let j = 1; j <= k; j++)
        for (let i = j; i <= n; i++)
          for (let a = j - 1; a < i; a++) {
            if (!ok(a, i) || cost[j - 1][a] === Infinity) continue;
            const c = cost[j - 1][a] + (sumOf(a, i) - ideal) ** 2 + weigh(run.slice(a, i));
            if (c < cost[j][i]) {
              cost[j][i] = c;
              from[j][i] = a;
            }
          }
      if (cost[k][n] === Infinity) continue;
      const cuts: number[] = [];
      for (let j = k, i = n; j > 0; i = from[j][i], j--) cuts.unshift(from[j][i]);
      cuts.push(n);
      return cuts.slice(0, -1).map((c, j) => run.slice(c, cuts[j + 1]));
    }
    return run.map((p) => [p]);
  };
  const mean = o.targets.reduce((a, b) => a + b, 0) / o.targets.length;
  const partition = (run: Placed<T>[]) => {
    for (const its of cutRun(
      run,
      mean,
      (ps, sum) =>
        o.rowFits
          ? o.rowFits(
              ps.map((p) => p.item),
              sum,
            )
          : sum <= o.maxSum,
      // A portrait a phone would leave alone on a line stands about 500px
      // tall at 390: it costs as much as a row a whole ratio off.
      (ps) =>
        phoneLines(ps, false).filter(
          (l) => l.length === 1 && l[0].item.ratio < (o.portraitBelow ?? 1),
        ).length,
    ))
      rows.push({ items: its, lines: [], sum: total(its), feature: false });
  };

  items.forEach((item, index) => {
    const placed: Placed<T> = { item, index, solo: false, tiers: [] };
    if (item.feature) {
      if (o.balance) {
        partition(current);
        current = [];
      } else settle();
      rows.push({ items: [placed], lines: [], sum: item.ratio, feature: true });
      return;
    }
    if (o.balance) {
      current.push(placed);
      return;
    }
    if (current.length && total(current) + item.ratio > o.maxSum) flush();
    current.push(placed);
    if (current.length >= o.maxPerRow || total(current) >= target()) flush();
  });
  if (o.balance) partition(current);
  else settle();

  for (const row of rows) {
    row.lines = phoneLines(row.items, row.feature);
    for (const line of row.lines) if (line.length === 1) line[0].solo = true;
  }

  // Tablets: each tier packs the whole gallery again, features alone.
  const all = rows.flatMap((r) => r.items);
  for (const t of o.tablets ?? []) {
    const fits = (ps: Placed<T>[], sum: number) =>
      (Math.min(...ps.map((p) => p.item.ratio)) * (t.width - (ps.length - 1) * t.gap)) / sum >=
      t.floor;
    const tierRows: Placed<T>[][] = [];
    let run: Placed<T>[] = [];
    for (const p of all) {
      if (p.item.feature) {
        tierRows.push(...cutRun(run, t.target, fits), [p]);
        run = [];
      } else run.push(p);
    }
    tierRows.push(...cutRun(run, t.target, fits));
    for (const r of tierRows) {
      const sum = total(r);
      r.forEach((p, i) => p.tiers.push({ start: i === 0, sum }));
    }
  }
  return rows;
}

/**
 * The share of the screen an item takes in `MediaRows`, as an `<img sizes>`,
 * for the browser's pick from a srcset. 1216px is the content width at
 * max-w-7xl less its gutters. From 768 to 1279 an item shares its tablet row,
 * and on a phone its line. With `capVh` (the rows' `cap`, in vh), every entry
 * is clamped to the width a capped item stands at, `capVh × ratio`: a lone
 * portrait at the cap is a third of the column wide, and claiming the column
 * fetched about eleven times the pixels it shows.
 *
 * `imageRatio` is the picture's own shape, where it can differ from the item's
 * frame. A picture that fills its frame (`object-cover`) is drawn at the
 * frame's height, so one wider than the frame is drawn wider than it, and each
 * entry is scaled to that (a 16:9 poster on a 9:16 Short is 3.16 times the
 * frame's width; #156).
 */
export function rowSizes<T extends RowItem>(
  placed: Placed<T>,
  row: Row<T>,
  { capVh, imageRatio }: { capVh?: number; imageRatio?: number } = {},
): string {
  const { ratio } = placed.item;
  const line = row.lines.find((l) => l.includes(placed)) ?? [placed];
  const drawn = Math.max(1, (imageRatio ?? ratio) / ratio);
  const claim = (width: number, unit: "px" | "vw") => {
    const size = `${Math.ceil(width * drawn)}${unit}`;
    return capVh ? `min(${size}, ${Math.ceil(capVh * ratio * drawn)}vh)` : size;
  };
  const share = (sum: number) => claim(Math.min(100, (100 * ratio) / sum), "vw");
  return (
    `(min-width: 1280px) ${claim((1216 * ratio) / row.sum, "px")}, ` +
    `(min-width: 1024px) ${share(placed.tiers[1]?.sum ?? row.sum)}, ` +
    `(min-width: 768px) ${share(placed.tiers[0]?.sum ?? row.sum)}, ` +
    share(total(line))
  );
}
