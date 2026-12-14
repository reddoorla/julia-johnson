import { expect, test } from "@playwright/test";
import {
  HYDRATED,
  HYDRATION_TIMEOUT,
  asReturningVisitor,
  isPlaceholderRepo,
} from "../smoke/routes";

// Scaffold: hovering a wall's "Show more" fold must not firm up every play
// mark inside it. A plain `group-hover` on the mark matched the <details>'s
// own `group` class, so one hover lit all 21 (review round 1, 2026-12-14).
// Computed style, so it stays out of the gate.
test("/producing/adidab: hovering the open fold leaves its play marks at rest", async ({
  page,
}) => {
  test.skip(isPlaceholderRepo, "needs the real Prismic content");
  await page.setViewportSize({ width: 1280, height: 900 });
  await asReturningVisitor(page);
  await page.goto("/producing/adidab");
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });

  const summary = page.locator("main details > summary").first();
  await summary.click();
  await summary.hover();
  const mark = page.locator("main details button span[aria-hidden='true']").first();
  await mark.scrollIntoViewIfNeeded();
  await summary.hover();
  const bg = await mark.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).toBe("rgba(0, 0, 0, 0)");
});
