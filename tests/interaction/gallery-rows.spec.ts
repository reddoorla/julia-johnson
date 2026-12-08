import { expect, test } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "../smoke/routes";

// On a phone a gallery row is a stack of lines, each one photo or a pair. A
// first build let a row of four share one 366px line, at 74.7px each (measured):
// the slivers Squarespace showed on House of 2K (69px). Geometry, so this is
// scaffold tier.
for (const path of ["/producing/nba-2k-mart", "/producing/borderlands"]) {
  test(`${path} at 390: no photo in an uncropped gallery is narrower than a third of the screen`, async ({
    page,
  }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    const widths = await page
      .locator("main [role=listitem] button")
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
    expect(widths.length).toBeGreaterThan(4);
    expect(Math.min(...widths)).toBeGreaterThan(390 / 3);
  });
}

// A portrait alone is no larger than in a row, only lonelier, so an uncropped
// gallery opens alone only on a landscape. nba-2k-mart's first photo is portrait
// (Nairobi's was, until that page was parked on 2026-12-08).
test("/producing/nba-2k-mart at 1280: a portrait first photo shares its row", async ({ page }) => {
  test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/producing/nba-2k-mart");
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
  // The case needs a portrait first: a landscape rightly opens alone.
  const first = page.locator("main [role=listitem] button img").first();
  await expect
    .poll(() => first.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
    .toBe(true);
  expect(await first.evaluate((el: HTMLImageElement) => el.naturalHeight > el.naturalWidth)).toBe(
    true,
  );
  const tops = await page
    .locator("main [role=listitem] button")
    .evaluateAll((els) => els.slice(0, 2).map((el) => Math.round(el.getBoundingClientRect().top)));
  expect(tops[0]).toBe(tops[1]);
});
