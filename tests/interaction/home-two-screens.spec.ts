import { expect, test } from "@playwright/test";
import {
  asReturningVisitor,
  HYDRATED,
  HYDRATION_TIMEOUT,
  isPlaceholderRepo,
} from "../smoke/routes";

// Replaces home-one-screen.spec.ts: the home page now leads with the work and
// keeps the reel under it, so it is no longer one screen. Julia's first note
// (2026-12-03): as much as possible in the first view, a small scroll at
// most. At 1280×800 the work starts on the first screen and the whole page is
// about two screens (2.1 at most). Geometry, so scaffold.
test("/ at 1280×800: the work is on the first screen, the page about two screens", async ({
  page,
}) => {
  test.skip(isPlaceholderRepo, "needs her projects");
  await page.setViewportSize({ width: 1280, height: 800 });
  await asReturningVisitor(page);
  await page.goto("/");
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
  const first = page
    .getByRole("region", { name: "Work" })
    .locator('a[href^="/producing/"]')
    .first();
  const box = await first.boundingBox();
  expect(box!.y + box!.height).toBeLessThanOrEqual(800);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  expect(height).toBeLessThanOrEqual(800 * 2.1);
});
