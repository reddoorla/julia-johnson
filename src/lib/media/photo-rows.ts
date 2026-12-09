// How PhotoGrid packs an uncropped gallery: dense rows (option C, the
// operator's choice of 2026-12-08, after Julia's email asked for more photos
// on each line and less endless scrolling). Kept here, out of the slice, so
// the tests pack with exactly what ships.
//
// Every width below assumes a classic scrollbar (15px), the narrowest a
// column gets: 1200px of the 1216 at 1280, and 688 and 944 of the 704 and 960
// at 768 and 1024.

import type { PackOptions, RowItem } from "./rows";

/** Below this ratio a photo counts as a portrait. */
export const PORTRAIT_BELOW = 1.2;
/** No photo in a row of several is narrower than this at 1280, nor from 768 to 1279, where each tablet tier packs the gallery again. */
export const PHOTO_FLOOR = 120;

const narrowest = (items: RowItem[], sum: number, width: number) =>
  (Math.min(...items.map((p) => p.ratio)) * (width - (items.length - 1) * 16)) / sum;

const portraitish = (p: RowItem) => p.ratio < PORTRAIT_BELOW;

export const photoRowOptions: PackOptions<RowItem> = {
  maxPerRow: 6,
  // Rows aim at a ratio sum of 5.6, the targets' mean: three or four
  // landscapes, or six portraits.
  targets: [5.2, 6],
  // Unread: `rowFits` decides what fits.
  maxSum: 7.2,
  // Even rows: a greedy pass left adidab's last row 393px tall under rows of
  // 190 and 209 at 1280 (review, round 1).
  balance: true,
  // A row fits while its narrowest photo is at least the floor across the
  // column at 1280, up to a sum of 7.2. Amazon's fourteen landscapes make four
  // rows (four 16:9s are 288px each), where a flat 6.4 made five, and a
  // portrait among landscapes stays wide.
  rowFits: (items, sum) => sum <= 7.2 && narrowest(items, sum, 1200) >= PHOTO_FLOOR,
  // On a phone two neighbours share a line only when they are of a like shape
  // and neither ratio is more than 1.45 times the other's (the narrower then
  // gets 41% of the line, 132px across 323 with a scrollbar): a portrait beside
  // a landscape left the portrait thinner than a third of a 390 screen (100px
  // on Borderlands in the prototype).
  phonePair: () => true,
  phonePairWith: (a, b) =>
    portraitish(a) === portraitish(b) &&
    Math.max(a.ratio, b.ratio) <= 1.45 * Math.min(a.ratio, b.ratio),
  portraitBelow: PORTRAIT_BELOW,
  // Between 768 and 1279px the rows sized for 1280 leave photos thin (69px on
  // adidab at 768 in the first build, 119px on borderlands at 1024), and
  // halving them left lines of 100 and 311px side by side. So each tier packs
  // the gallery again at the same target, as dense as its own column lets the
  // floor hold. (A target scaled to the column, 3.2 at 768, kept the row
  // height of 1280 but made Amazon's gallery 2.7 times as tall.)
  tablets: [
    { width: 688, gap: 16, floor: PHOTO_FLOOR, target: 5.6 },
    { width: 944, gap: 16, floor: PHOTO_FLOOR, target: 5.6 },
  ],
};
