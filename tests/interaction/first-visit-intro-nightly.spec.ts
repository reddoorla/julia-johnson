import { expect, test } from "@playwright/test";
import { isPlaceholderRepo, HYDRATION_TIMEOUT } from "../smoke/routes";

// The first-visit intro's two races against a clock, in the nightly tier
// (package.json test:nightly), beside the modal scroll lock: real behaviour a
// visitor would notice, but each waits on a timer.

test("if the app never loads, the cover lifts and the site shows", async ({ page }) => {
  test.skip(isPlaceholderRepo, "needs her home page");
  // Every script the app is built from, refused: the head script runs,
  // nothing takes the cover over, and its own 6s failsafe lifts it. By type,
  // not path: on preview the stylesheet is under /_app/ too, and refusing it
  // left no cover to lift (found in #82 review, round 3).
  await page.route("**/*", (r) =>
    r.request().resourceType() === "script" ? r.abort() : r.fallback(),
  );
  await page.goto("/");
  await expect(page.locator("[data-intro-cover]")).toBeVisible();
  await expect(page.locator("[data-intro-cover]")).toBeHidden({ timeout: 10_000 });
});

// The head script also asks document.fonts for the cover's face. A browser
// without document.fonts (EdgeHTML, old Safari) must still get the failsafe:
// the font call once came first and its throw skipped the timer (#82 review,
// round 3). Scripts refused by type, as above. It shadows document.fonts in
// Chromium, so it proves the script's order (the failsafe is armed before the
// font call can throw), not EdgeHTML or old Safari themselves (#84).
test("without document.fonts, the cover still lifts if the app never loads", async ({ page }) => {
  test.skip(isPlaceholderRepo, "needs her home page");
  await page.addInitScript(() =>
    Object.defineProperty(document, "fonts", { value: undefined, configurable: true }),
  );
  await page.route("**/*", (r) =>
    r.request().resourceType() === "script" ? r.abort() : r.fallback(),
  );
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
