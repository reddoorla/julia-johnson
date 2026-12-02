import { expect, test } from "@playwright/test";
import { isPlaceholderRepo, HYDRATION_TIMEOUT } from "../smoke/routes";

// The first-visit intro's two races against a clock, in the nightly tier
// (package.json test:nightly), beside the modal scroll lock: real behaviour a
// visitor would notice, but each waits on a timer.

test("if the app never loads, the cover lifts and the site shows", async ({ page }) => {
  test.skip(isPlaceholderRepo, "needs her home page");
  // Every module the app is built from, refused: the head script runs,
  // nothing takes the cover over, and its own 6s failsafe lifts it.
  await page.route(/\/(_app|node_modules|src|@vite|@fs|\.svelte-kit)\//, (r) => r.abort());
  await page.goto("/");
  await expect(page.locator("[data-intro-cover]")).toBeVisible();
  await expect(page.locator("[data-intro-cover]")).toBeHidden({ timeout: 10_000 });
});

test("the page behind does not scroll while the reel is up", async ({ page }) => {
  test.skip(isPlaceholderRepo, "needs her home page");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("dialog")).toBeVisible({ timeout: HYDRATION_TIMEOUT });
  expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).toBe("hidden");
  await page.mouse.wheel(0, 600);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
