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
   * position in `items`), when `halve` asked for a split.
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
   * Whether a row stands as two lines on a tablet (MediaRows, 768 to 1023px):
   * a dense row there leaves its narrowest items thin. The split evens the
   * two halves' sums. No row splits unless given.
   */
  halve?: (row: { items: T[]; sum: number }) => boolean;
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

  items.forEach((item, index) => {
    const placed = { item, index, solo: false };
    if (item.feature) {
      settle();
      rows.push({ items: [placed], lines: [], sum: item.ratio, feature: true });
      return;
    }
    if (current.length && total(current) + item.ratio > o.maxSum) flush();
    current.push(placed);
    if (current.length >= o.maxPerRow || total(current) >= target()) flush();
  });
  settle();

  // Phones: two neighbours that may pair, and suit each other, share a line;
  // anything else, and every feature, takes a line of its own.
  // Pairing runs from the row's end by default, so an odd one out leads its
  // row and a gallery ends on a pair, not on one tall photo. With
  // pairFrom "start" an odd one out ends its row instead (the video wall).
  const fromEnd = (o.pairFrom ?? "end") === "end";
  for (const row of rows) {
    const list = fromEnd ? [...row.items].reverse() : row.items;
    const lines: Placed<T>[][] = [];
    for (let i = 0; i < list.length; i++) {
      const next = list[i + 1];
      if (
        !row.feature &&
        next &&
        o.phonePair(list[i].item) &&
        o.phonePair(next.item) &&
        (o.phonePairWith?.(list[i].item, next.item) ?? true)
      ) {
        lines.push(fromEnd ? [next, list[i]] : [list[i], next]);
        i++;
      } else {
        list[i].solo = true;
        lines.push([list[i]]);
      }
    }
    row.lines = fromEnd ? lines.reverse() : lines;

    // Tablets: the split that leaves the two lines' sums closest.
    if (
      !row.feature &&
      row.items.length > 1 &&
      o.halve?.({ items: row.items.map((p) => p.item), sum: row.sum })
    ) {
      const gap = (at: number) => Math.abs(row.sum - 2 * total(row.items.slice(0, at)));
      let best = 1;
      for (let k = 2; k < row.items.length; k++) if (gap(k) < gap(best)) best = k;
      row.split = best;
    }
  }
  return rows;
}
