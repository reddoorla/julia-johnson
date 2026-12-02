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
  /** Whether two neighbours may share a line on a phone. */
  phonePair: (item: T) => boolean;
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

  items.forEach((item, index) => {
    const placed = { item, index, solo: false };
    if (item.feature) {
      flush();
      rows.push({ items: [placed], lines: [], sum: item.ratio, feature: true });
      return;
    }
    if (current.length && total(current) + item.ratio > o.maxSum) flush();
    current.push(placed);
    if (current.length >= o.maxPerRow || total(current) >= target()) flush();
  });

  // A short last row joins the one before it, when that row has room: one
  // lone photo after a full row reads as left behind.
  if (current.length) {
    const prev = rows.at(-1);
    const short = total(current) < target() / 2;
    if (
      short &&
      prev &&
      !prev.feature &&
      prev.items.length + current.length <= o.maxPerRow &&
      prev.sum + total(current) <= o.maxSum
    ) {
      prev.items.push(...current);
      prev.sum = total(prev.items);
      current = [];
    } else if (short && prev && !prev.feature) {
      // Too full to join: borrow from the row before until the two are even
      // (four and one become three and two), so nothing is left behind.
      while (
        prev.items.length > current.length + 1 &&
        total(current) + prev.items.at(-1)!.item.ratio <= o.maxSum
      )
        current.unshift(prev.items.pop()!);
      prev.sum = total(prev.items);
      flush();
    } else flush();
  }

  // Phones: two neighbours that may pair share a line; anything else, and
  // every feature, takes a line of its own.
  for (const row of rows) {
    const list = row.items;
    for (let i = 0; i < list.length; i++) {
      const next = list[i + 1];
      if (!row.feature && next && o.phonePair(list[i].item) && o.phonePair(next.item)) {
        row.lines.push([list[i], next]);
        i++;
      } else {
        list[i].solo = true;
        row.lines.push([list[i]]);
      }
    }
  }
  return rows;
}
