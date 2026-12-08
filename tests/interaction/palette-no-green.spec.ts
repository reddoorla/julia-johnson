import { expect, test } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "../smoke/routes";

// Her colours were white, black and the Nairobi photos' (the operator,
// 2026-12-01: "I would kill the green in the footer, white black and nairobi
// are her colors"), and since 2026-12-08 are white, black and greys
// (theme-contrast.test.ts holds the tokens to a chroma ceiling). This scans
// what each page paints, every element's text, background, four border
// sides, fill, stroke and outline colour (not pseudo-elements or shadows),
// for a green. A colour on a page is a design value, so this is scaffold
// tier: if a human brings a green back on purpose, this test is what changes.
const isGreen = (rgba: number[]) => {
  const [r, g, b, a] = rgba;
  if (a === 0) return false;
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const d = max - min;
  if (d === 0) return false;
  const l = (max + min) / 2;
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  // Green runs roughly 75 to 165 degrees; a near-grey has no hue to speak of.
  return s >= 0.12 && h >= 75 && h <= 165;
};

for (const path of ["/", "/producing", "/about", "/producing/amazon-mgm-studios", "/privacy"]) {
  test(`${path} paints no green`, async ({ page }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(path);
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    const painted = await page.evaluate(() => {
      const cx = document.createElement("canvas").getContext("2d")!;
      const rgba = (c: string) => {
        cx.clearRect(0, 0, 1, 1);
        cx.fillStyle = "#000";
        cx.fillStyle = c;
        cx.fillRect(0, 0, 1, 1);
        return [...cx.getImageData(0, 0, 1, 1).data];
      };
      const out: { el: string; prop: string; rgba: number[] }[] = [];
      for (const el of document.querySelectorAll("body *")) {
        // Not painted: hidden itself or inside a hidden ancestor.
        if (!el.checkVisibility({ visibilityProperty: true })) continue;
        const cs = getComputedStyle(el);
        for (const prop of [
          "color",
          "backgroundColor",
          "borderTopColor",
          "borderRightColor",
          "borderBottomColor",
          "borderLeftColor",
          "fill",
          "stroke",
          "outlineColor",
        ] as const) {
          const v = cs[prop];
          if (!v || v === "none" || v.startsWith("url(")) continue;
          out.push({ el: el.outerHTML.slice(0, 60), prop, rgba: rgba(v) });
        }
      }
      return out;
    });
    // Positive evidence the scan read the page: her black ground is in it.
    expect(painted.some((p) => p.rgba.join() === "31,30,26,255")).toBe(true);
    const greens = painted.filter((p) => isGreen(p.rgba));
    expect(greens).toEqual([]);
  });
}
