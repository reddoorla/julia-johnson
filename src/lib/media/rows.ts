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
}

export interface Row<T> {
  items: Placed<T>[];
  /** The row as a phone shows it: lines of one item, or of a pair. */
  lines: Placed<T>[][];
  /**
   * On a tablet the row breaks onto a second line before this item (its
   * position in `items`), when the `tablet` option asked for a split.
   */
  split?: number;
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
   * The row count is the run's sum over the targets' mean, rounded; no row
   * passes maxPerRow or maxSum. targets alternate only without it.
   */
  balance?: boolean;
  /**
   * With `balance`, whether these items may share a row, in place of maxSum
   * (a sum says little: four 16:9s at 7.1 are wide enough, while one portrait
   * among them would be thin). A row of one always fits.
   */
  rowFits?: (items: T[], sum: number) => boolean;
  /**
   * A tablet (MediaRows, 768 to 1023px): a row whose narrowest item would be
   * under `floor` px across a `width` px column breaks onto a second line.
   * The break goes where the narrowest item comes out widest, never leaving
   * a line shorter than a ratio of 1.2 (a lone portrait would stand taller
   * than the screen). No row splits unless given.
   */
  tablet?: { width: number; gap: number; floor: number };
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

  // Balanced: the partition of a run into k rows whose sums stray least
  // from the run's mean, by dynamic programming over the break points.
  const partition = (run: Placed<T>[]) => {
    const n = run.length;
    if (!n) return;
    const pre = [0];
    for (const p of run) pre.push(pre.at(-1)! + p.item.ratio);
    const sumOf = (a: number, b: number) => pre[b] - pre[a];
    const mean = o.targets.reduce((a, b) => a + b, 0) / o.targets.length;
    const fits = (a: number, b: number) =>
      b - a <= o.maxPerRow &&
      (b - a === 1 ||
        (o.rowFits
          ? o.rowFits(
              run.slice(a, b).map((p) => p.item),
              sumOf(a, b),
            )
          : sumOf(a, b) <= o.maxSum));
    for (let k = Math.max(1, Math.round(pre[n] / mean)); k <= n; k++) {
      const ideal = pre[n] / k;
      // cost[j][i]: the best j rows over the first i items; from[j][i]: where
      // the last of them starts.
      const cost = Array.from({ length: k + 1 }, () => Array(n + 1).fill(Infinity));
      const from = Array.from({ length: k + 1 }, () => Array(n + 1).fill(0));
      cost[0][0] = 0;
      for (let j = 1; j <= k; j++)
        for (let i = j; i <= n; i++)
          for (let a = j - 1; a < i; a++) {
            if (!fits(a, i) || cost[j - 1][a] === Infinity) continue;
            // A portrait a phone would leave alone on a line stands about
            // 500px tall at 390: it costs as much as a row a whole ratio off.
            const lonePortraits = phoneLines(run.slice(a, i), false).filter(
              (l) => l.length === 1 && l[0].item.ratio < 1,
            ).length;
            const c = cost[j - 1][a] + (sumOf(a, i) - ideal) ** 2 + lonePortraits;
            if (c < cost[j][i]) {
              cost[j][i] = c;
              from[j][i] = a;
            }
          }
      if (cost[k][n] === Infinity) continue;
      const cuts: number[] = [];
      for (let j = k, i = n; j > 0; i = from[j][i], j--) cuts.unshift(from[j][i]);
      cuts.push(n);
      for (let j = 0; j < k; j++) {
        const its = run.slice(cuts[j], cuts[j + 1]);
        rows.push({ items: its, lines: [], sum: total(its), feature: false });
      }
      return;
    }
  };

  items.forEach((item, index) => {
    const placed = { item, index, solo: false };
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

    // Tablets: split a row whose narrowest item would be under the floor.
    const t = o.tablet;
    if (t && row.items.length > 1) {
      const narrowest = (ps: Placed<T>[]) =>
        (Math.min(...ps.map((p) => p.item.ratio)) * (t.width - (ps.length - 1) * t.gap)) /
        total(ps);
      const whole = narrowest(row.items);
      if (whole < t.floor) {
        // The candidate whose narrowest item is widest, the evener sums
        // breaking a tie (within half a pixel).
        let best: { k: number; score: number; gap: number } | undefined;
        for (let k = 1; k < row.items.length; k++) {
          const a = row.items.slice(0, k);
          const b = row.items.slice(k);
          if (total(a) < 1.2 || total(b) < 1.2) continue;
          const c = {
            k,
            score: Math.min(narrowest(a), narrowest(b)),
            gap: Math.abs(total(a) - total(b)),
          };
          if (
            !best ||
            c.score > best.score + 0.5 ||
            (c.score > best.score - 0.5 && c.gap < best.gap)
          )
            best = c;
        }
        if (best && best.score > whole) row.split = best.k;
      }
    }
  }
  return rows;
}
