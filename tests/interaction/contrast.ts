import type { Locator } from "@playwright/test";

// WCAG contrast for the specs, in one place (reddoorla/julia-johnson#64): the
// same four helpers had been copied into each spec that measures a colour,
// and #63's first draft of one dropped a border colour's alpha and measured
// translucent grounds wrong, green both times. So a colour here carries its
// alpha, a translucent one is composited onto what is under it before it is
// measured, and `ratio` refuses a colour that is still translucent rather
// than read it as opaque. Its known-good and known-bad cases are in
// contrast.test.ts.

/** sRGB 0-255 channels and an alpha from 0 to 1. */
export type Rgba = [number, number, number, number];

/** `top` drawn over `under` (source-over), alpha kept. */
export function over(top: Rgba, under: Rgba): Rgba {
  const a = top[3] + under[3] * (1 - top[3]);
  if (a === 0) return [0, 0, 0, 0];
  const mix = (i: number) => (top[i] * top[3] + under[i] * under[3] * (1 - top[3])) / a;
  return [mix(0), mix(1), mix(2), a];
}

/** WCAG relative luminance of an opaque colour. */
export function luminance([r, g, b, a]: Rgba): number {
  if (a < 1) throw new Error(`luminance of a translucent colour (alpha ${a}): composite it first`);
  return [r, g, b]
    .map((c) => c / 255)
    .map((s) => (s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
}

/** WCAG contrast ratio of two opaque colours, 1 to 21. */
export function ratio(a: Rgba, b: Rgba): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** An opaque #rgb or #rrggbb token, for the unit tests that read app.css. */
export function hex(value: string): Rgba {
  const h = value.replace(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/i, "#$1$1$2$2$3$3");
  if (!/^#[0-9a-f]{6}$/i.test(h)) throw new Error(`not an opaque hex colour: ${value}`);
  const channel = (i: number) => parseInt(h.slice(i, i + 2), 16);
  return [channel(1), channel(3), channel(5), 1];
}

/** Each CSS colour, as the page computes it (oklab, color(), rgb()), in
 *  sRGB with its alpha: painted to a canvas and read back. */
export function rgbaIn(scope: Locator, css: string[]): Promise<Rgba[]> {
  return scope.evaluate((_, colours) => {
    const ctx = document.createElement("canvas").getContext("2d")!;
    return colours.map((c) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = c;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      return [r, g, b, a / 255];
    });
  }, css) as Promise<Rgba[]>;
}

/** The ground drawn behind an element: its ancestors' backgrounds, nearest
 *  first down to the first opaque one, composited from the bottom up over
 *  `base` (the canvas a page with no opaque ground shows). */
export async function groundBehind(el: Locator, base: Rgba = [255, 255, 255, 1]): Promise<Rgba> {
  const backgrounds = await el.evaluate((node) => {
    const out: string[] = [];
    for (let n = node.parentElement; n; n = n.parentElement)
      out.push(getComputedStyle(n).backgroundColor);
    return out;
  });
  const layers: Rgba[] = [];
  for (const bg of await rgbaIn(el, backgrounds)) {
    if (bg[3] > 0) layers.push(bg);
    if (bg[3] === 1) break;
  }
  return layers.reverse().reduce((ground, top) => over(top, ground), base);
}
