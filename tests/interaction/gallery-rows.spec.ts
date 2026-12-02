import { expect, test } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "../smoke/routes";

// On a phone a gallery row is a stack of lines, each one photo or a pair. A
// first build let a row of four share one 366px line, at about 85px each:
// the slivers Squarespace showed on House of 2K (69px). Geometry, so this is
// scaffold tier.
for (const path of ["/producing/nba-2k-mart", "/nairobi", "/producing/borderlands"]) {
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
