import { expect, test } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "../smoke/routes";

// `sm:` is the brand sheet's 560px step (reddoorla/julia-johnson#20). The
// theme named it with Tailwind v3's `--screen-sm`, which v4 never reads, so
// `sm:` was v4's 640px. The Producing grid is an `sm:grid-cols-2` user: at
// 600 it is two columns now, and at 559 still one. Layout, so scaffold tier.
for (const [width, columns] of [
  [559, 1],
  [600, 2],
] as const) {
  test(`/producing at ${width}: the case-study grid is ${columns} column(s)`, async ({ page }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/producing");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    const lefts = await page
      .locator("main ul > li")
      .evaluateAll(
        (items) => new Set(items.map((li) => Math.round(li.getBoundingClientRect().left))).size,
      );
    expect(lefts).toBe(columns);
  });
}

// The footer's side inset steps with the page's at md, so the nav's
// wordmark, the page's content and the footer's mark share one left edge.
// With `sm:` at 560 the footer's `sm:px-8` put it 12px in from everything
// else from 560 to 767 (and, before, from 640).
for (const width of [600, 700, 1280]) {
  test(`/producing at ${width}: nav, content and footer share a left edge`, async ({ page }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/producing");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    const lefts = await page.evaluate(() =>
      ["nav a", "main ul > li", "footer a"].map((s) =>
        Math.round(document.querySelector(s)!.getBoundingClientRect().left),
      ),
    );
    expect(new Set(lefts).size, JSON.stringify(lefts)).toBe(1);
  });
}
