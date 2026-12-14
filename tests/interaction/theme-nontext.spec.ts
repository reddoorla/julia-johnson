import { expect, test } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "../smoke/routes";
import { over, ratio, rgbaIn } from "./contrast";

// Scaffold tier: computed colours. axe does not measure non-text contrast
// (WCAG 1.4.11), so the carousel's inactive dots, the one UI part that is
// only a colour on the page ground, are measured here in both themes (round
// 1: `bg-ink/40` on Day's white was 2.47:1).
test.skip(isPlaceholderRepo, "the carousel is on her case studies");

for (const theme of ["night", "day"] as const) {
  test(`the carousel's inactive dots are 3:1 on the ${theme} ground`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("jj-theme", t), theme);
    await page.goto("/producing/amazon-mgm-studios");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    const dot = page
      .locator('button[aria-label^="Go to slide"]:not([aria-current]) > span')
      .first();
    await expect(dot).toBeAttached();
    // Computed colours come back in whatever space the utility wrote
    // (Tailwind's opacity steps are oklab), so a canvas turns each into sRGB.
    const [fill, ground] = await rgbaIn(dot, [
      await dot.evaluate((el) => getComputedStyle(el).backgroundColor),
      await dot.evaluate(() => getComputedStyle(document.body).backgroundColor),
    ]);
    expect(ratio(over(fill, ground), ground)).toBeGreaterThanOrEqual(3);
  });
}
