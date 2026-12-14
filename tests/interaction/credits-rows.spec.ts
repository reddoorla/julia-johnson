import { expect, test } from "@playwright/test";
import {
  HYDRATED,
  HYDRATION_TIMEOUT,
  isPlaceholderRepo,
  asReturningVisitor,
} from "../smoke/routes";

// Credits on a case study: a label that wraps to two lines ("COMMERCIAL
// PRODUCTION COMPANY" on /producing/ho2k at 560 and 700) pushed its name
// below the name beside it (reddoorla/julia-johnson#33). Names in one row of
// the list share a line. Geometry, so scaffold tier.
for (const width of [560, 700]) {
  test(`/producing/ho2k at ${width}: names in a row of credits share a line`, async ({ page }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    await asReturningVisitor(page);
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/producing/ho2k");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    await page.evaluate(() => document.fonts.ready);
    const rows = await page.locator('section[data-slice-type="credits"] dl').evaluate((dl) => {
      const byRow = new Map<number, { label: number; name: number }[]>();
      for (const item of dl.children) {
        const dt = item.querySelector("dt")!;
        const range = document.createRange();
        range.selectNodeContents(dt);
        const labelLines = new Set(
          [...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top)),
        ).size;
        const top = Math.round(dt.getBoundingClientRect().top);
        const name = item.querySelector("dd")!.getBoundingClientRect().top;
        byRow.set(top, [...(byRow.get(top) ?? []), { label: labelLines, name }]);
      }
      return [...byRow.values()];
    });
    // Positive evidence: two credits share a row, and in one of those rows a
    // label wraps while its neighbour's does not, the case the issue is about.
    const mixed = rows.filter((r) => r.length > 1 && new Set(r.map((c) => c.label)).size > 1);
    expect(mixed.length, JSON.stringify(rows)).toBeGreaterThan(0);
    for (const row of rows) {
      const names = row.map((c) => c.name);
      expect(Math.max(...names) - Math.min(...names), JSON.stringify(row)).toBeLessThanOrEqual(1);
    }
  });
}
