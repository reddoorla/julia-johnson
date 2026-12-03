import { expect, test } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "../smoke/routes";

// Photo strips run edge to edge (Julia's notes, 2026-12-03: "maybe the width
// margins can be removed so photo strips can elongate?"); text keeps its
// measure, and nothing scrolls sideways on a phone. Geometry, so scaffold.
for (const width of [1280, 390]) {
  for (const [path, strip] of [
    ["/nairobi", '[data-slice-type="photo_grid"] [role="list"]'],
    ["/producing/borderlands", ".project-overview [role='list']"],
  ] as const) {
    test(`${path} at ${width}: the photos run edge to edge`, async ({ page }) => {
      test.skip(isPlaceholderRepo, "needs her content");
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
      const box = await page.locator(strip).first().boundingBox();
      // The page's own width: the body's, which stops at a desktop scrollbar.
      const inner = await page.evaluate(() => document.body.getBoundingClientRect().width);
      expect(box!.x).toBeLessThanOrEqual(0.5);
      expect(box!.x + box!.width).toBeGreaterThanOrEqual(inner - 0.5);
      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(sideways).toBeLessThanOrEqual(0);
    });
  }
}
