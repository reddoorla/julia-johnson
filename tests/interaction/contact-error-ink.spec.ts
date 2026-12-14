import { expect, test } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT } from "../smoke/routes";
import { ratio, rgbaIn } from "./contrast";

// Scaffold tier: computed colours. The contact form's red (`--error-ink`,
// app.css) is set per theme. Field.test.ts reads each declared value against
// its theme's ground, but only a browser knows which declaration wins with
// `data-theme="day"` on <html> itself: review round 2 (2026-12-10) found a
// later plain `:root` default winning there, Night's red on white at 2.89:1.
// The required mark is always on the page, so nothing has to be submitted;
// the selector is the mark itself, since every input's class names
// `--error-ink` too (for aria-invalid) and an input's colour is the ink. It
// measures the computed colour: with the form unconfigured the fieldset is
// at half opacity, which WCAG exempts as inactive.

for (const theme of ["night", "day"] as const) {
  test(`/contact: the form's red reads 4.5:1 on the ${theme} ground`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("jj-theme", t), theme);
    await page.goto("/contact");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    const mark = page.locator('main form label [class*="--error-ink"]', { hasText: "*" }).first();
    await expect(mark).toBeAttached();
    const [ink, ground] = await rgbaIn(mark, [
      await mark.evaluate((el) => getComputedStyle(el).color),
      await mark.evaluate(() => getComputedStyle(document.body).backgroundColor),
    ]);
    // Positive evidence that the theme took: Day's ground is white, Night's is not.
    expect(ground[0] === 255).toBe(theme === "day");
    expect(ratio(ink, ground)).toBeGreaterThanOrEqual(4.5);
  });
}
