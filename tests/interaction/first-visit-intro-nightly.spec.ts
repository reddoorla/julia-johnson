import { expect, test } from "@playwright/test";
import { isPlaceholderRepo, HYDRATION_TIMEOUT } from "../smoke/routes";

// The first-visit intro's races against a clock, in the nightly tier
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

// Escape, then Tab at once: the Tab must start at the top of the page. A race
// against a clock: under reduced motion a Tab within about 20ms of the Escape
// is lost (reddoorla/julia-johnson#67, open), and in the gate the Tab landed
// in that window once under load (#136), so it left the gate unchanged. The
// gate keeps the same contract through the ✕ (first-visit-intro.spec.ts).
// When this goes red, it is #67.
test("after Escape closes it, the next Tab starts at the top of the page", async ({ page }) => {
  test.skip(isPlaceholderRepo, "needs her home page");
  await page.goto("/");
  const lightbox = page.getByRole("dialog");
  await expect(lightbox).toBeVisible({ timeout: HYDRATION_TIMEOUT });
  await page.keyboard.press("Escape");
  await expect(lightbox).toHaveCount(0);
  // No wait for anything else: focus is handed back in the same task as the
  // close (round 6 of #51 found the wait added in round 5 synced on nothing).
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
});
