import { expect, test } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "../smoke/routes";

// Two numbers in the CSS come from the display face's own outlines
// (static/fonts/README.md, "The JJ mark and the favicons"), so a new face
// needs them measured again. This measures both against the face the page
// actually loaded, with the browser's own ink bounds, so a swap that skips the
// re-measure goes red here. Pixel geometry, so scaffold tier.
//
// - The cover's mark is as wide in ink as the old monogram image was,
//   clamp(5.5rem, 24vw, 9rem): its size is that width divided by the pair's
//   ink width in em (`.intro-mark`, FirstVisitIntro.svelte).
// - The footer's mark has its box the ink: the leading is chosen so the
//   line box is the capitals' height, and the footer's row keeps its height
//   (Footer.svelte).

/** "JJ"'s ink, as the browser draws it in `family` at `px`, at the logo's
 *  −0.01em tracking. Drawn at 1000px and scanned for its inked pixels, then
 *  scaled down: canvas's measureText rounds ink bounds outward, about 1% even
 *  at 2048px (1504 units for a J 1490 tall), more than these numbers move by.
 *  The scan is good to a pixel in 1000. */
async function inkOf(page: import("@playwright/test").Page, family: string, px: number) {
  return page.evaluate(
    async ({ family, px }) => {
      const BIG = 1000;
      const font = `800 ${BIG}px "${family}"`;
      await document.fonts.load(font, "J");
      const W = 2 * BIG;
      const H = 2 * BIG;
      const ctx = new OffscreenCanvas(W, H).getContext("2d", { willReadFrequently: true })!;
      ctx.font = font;
      ctx.letterSpacing = `${-0.01 * BIG}px`;
      ctx.fillText("JJ", BIG / 4, BIG * 1.25);
      const { data } = ctx.getImageData(0, 0, W, H);
      let [x0, y0, x1, y1] = [W, H, -1, -1];
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++)
          if (data[(y * W + x) * 4 + 3] > 127) {
            x0 = Math.min(x0, x);
            x1 = Math.max(x1, x);
            y0 = Math.min(y0, y);
            y1 = Math.max(y1, y);
          }
      return {
        loaded: document.fonts.check(font, "J"),
        width: ((x1 - x0 + 1) * px) / BIG,
        height: ((y1 - y0 + 1) * px) / BIG,
      };
    },
    { family, px },
  );
}

for (const width of [390, 1280]) {
  test(`at ${width}: the cover's JJ is the old monogram's width in ink`, async ({ page }) => {
    test.skip(isPlaceholderRepo, "needs her home page");
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    const mark = page.locator("[data-intro-cover] [data-jj-mark]");
    const px = await mark.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    const target = Math.min(Math.max(88, 0.24 * width), 144);
    const ink = await inkOf(page, "JJ Mark", px);
    expect(ink.loaded, "the cover's face did not load").toBe(true);
    expect(
      Math.abs(ink.width / target - 1),
      `ink ${ink.width.toFixed(2)}px against ${target.toFixed(2)}px at ${px.toFixed(2)}px`,
    ).toBeLessThan(0.004);
  });

  test(`at ${width}: the footer's JJ has its box the ink`, async ({ page }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/about");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    const mark = page.locator("footer [data-jj-mark]");
    const box = await mark.evaluate((el) => ({
      px: parseFloat(getComputedStyle(el).fontSize),
      height: el.getBoundingClientRect().height,
    }));
    const ink = await inkOf(page, "JJ Display", box.px);
    expect(ink.loaded, "the display face did not load").toBe(true);
    expect(
      Math.abs(box.height - ink.height),
      `box ${box.height.toFixed(2)}px, ink ${ink.height.toFixed(2)}px`,
    ).toBeLessThan(1);
  });
}
