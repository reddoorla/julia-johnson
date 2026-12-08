import { expect, test, type Page } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, faceOf, isPlaceholderRepo } from "./routes";

// The first-visit intro (FirstVisitIntro.svelte; the operator, 2026-12-02): the
// first visit to the home page opens on the JJ mark, then her reel in a
// lightbox with one Play button outside the frame. Remembered in the browser.
// A visitor would call each of these a bug: an intro that comes back every
// visit, or on a page that is not home; a reel with the browser's controls or
// no way to pause; a lightbox that cannot be left by a click outside, Escape
// or a visible close; focus left outside the dialog, or lost after it; and,
// without JavaScript, anything but the site. What is timed (the mark, the
// fades, the failsafe) is in tests/interaction/first-visit-intro-*.spec.ts.

const lightbox = (page: Page) => page.getByRole("dialog");
const cover = (page: Page) => page.locator("[data-intro-cover]");

async function reachLightbox(page: Page) {
  await page.goto("/");
  await expect(lightbox(page)).toBeVisible({ timeout: HYDRATION_TIMEOUT });
}

test.describe("the first-visit intro", () => {
  test.skip(isPlaceholderRepo, "needs her home page and its reel");

  // The operator, 2026-12-07: "fix the logo, it's still the old JJ". The
  // cover's mark is "JJ" in her display face, as the footer's is, through
  // "JJ Mark": the same file with font-display: block, so a slow connection
  // shows the cover's ground until the face arrives, never "JJ" in a
  // fallback font (#82 review, round 1).
  test(
    "the cover's mark is JJ in the display face, held for it",
    { tag: "@smoke" },
    async ({ page }) => {
      await page.goto("/");
      const mark = cover(page).locator("[data-jj-mark]");
      await expect(mark).toHaveText("JJ");
      expect(await faceOf(mark)).toEqual({ family: "JJ Mark", loaded: true });
      const faces = await page.evaluate(() =>
        [...document.fonts]
          .filter((f) => f.family.replace(/["']/g, "") === "JJ Mark")
          .map((f) => f.display),
      );
      // The face can be listed twice (seen once in five `pnpm verify` runs on
      // the preview build, 2026-12-07): every copy must block.
      expect(faces.length).toBeGreaterThan(0);
      expect(new Set(faces)).toEqual(new Set(["block"]));
    },
  );

  test(
    "opens the reel with Play focused outside the frame, and no native controls",
    { tag: "@smoke" },
    async ({ page }) => {
      await page.goto("/");
      await expect(lightbox(page)).toBeVisible({ timeout: HYDRATION_TIMEOUT });
      const play = lightbox(page).getByRole("button", { name: "Play" });
      await expect(play).toBeFocused();
      const video = lightbox(page).locator("video");
      expect(await video.evaluate((v: HTMLVideoElement) => v.controls)).toBe(false);
      // Outside the frame: the button is not inside the video's box.
      expect(await play.evaluate((b) => b.closest("video"))).toBeNull();
    },
  );

  test(
    "Play plays the reel with sound and becomes Pause, which pauses it",
    { tag: "@smoke" },
    async ({ page }) => {
      await reachLightbox(page);
      const video = lightbox(page).locator("video");
      await lightbox(page).getByRole("button", { name: "Play" }).click();
      const pause = lightbox(page).getByRole("button", { name: "Pause" });
      await expect(pause).toBeVisible();
      expect(await video.evaluate((v: HTMLVideoElement) => v.paused || v.muted)).toBe(false);
      await pause.click();
      await expect(lightbox(page).getByRole("button", { name: "Play" })).toBeVisible();
      expect(await video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
    },
  );

  test(
    "a click outside the reel closes it and leaves the home page as it is",
    { tag: "@smoke" },
    async ({ page }) => {
      await reachLightbox(page);
      await lightbox(page).getByRole("button", { name: "Play" }).click();
      await expect(lightbox(page).getByRole("button", { name: "Pause" })).toBeVisible();
      const video = lightbox(page).locator("video");
      const box = (await page.viewportSize())!;
      await page.mouse.click(8, box.height - 8);
      await expect(lightbox(page)).toHaveCount(0);
      await expect(cover(page)).toBeHidden();
      await expect(video).toHaveCount(0);
      // The home page's own reel, in its frame, is still there.
      await expect(page.getByRole("main").locator("video")).toHaveCount(1);
      expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
    },
  );

  for (const way of ["Escape", "the close button"] as const) {
    test(`${way} closes it too`, { tag: "@smoke" }, async ({ page }) => {
      await reachLightbox(page);
      if (way === "Escape") await page.keyboard.press("Escape");
      else await lightbox(page).getByRole("button", { name: "Close" }).click();
      await expect(lightbox(page)).toHaveCount(0);
    });
  }

  test(
    "after it closes, the next Tab starts at the top of the page",
    { tag: "@smoke" },
    async ({ page }) => {
      await reachLightbox(page);
      await page.keyboard.press("Escape");
      await expect(lightbox(page)).toHaveCount(0);
      // No wait for anything else: focus is handed back in the same task as
      // the close (round 6 found the wait added in round 5 synced on nothing).
      await page.keyboard.press("Tab");
      await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
    },
  );

  test("a return visit has no intro", { tag: "@smoke" }, async ({ page }) => {
    await reachLightbox(page);
    await page.keyboard.press("Escape");
    await expect(lightbox(page)).toHaveCount(0);
    await page.reload();
    await page.locator(HYDRATED).waitFor({ state: "attached", timeout: HYDRATION_TIMEOUT });
    await expect(cover(page)).toBeHidden();
    await expect(lightbox(page)).toHaveCount(0);
  });

  test(
    "no intro when the first page is not home, nor on going home from it",
    { tag: "@smoke" },
    async ({ page }) => {
      await page.goto("/about");
      await page.locator(HYDRATED).waitFor({ state: "attached", timeout: HYDRATION_TIMEOUT });
      await page
        .getByRole("contentinfo")
        .getByRole("link", { name: /^JJ, Julia Johnson, home$/ })
        .click();
      await expect(page).toHaveURL(/\/$/);
      await expect(cover(page)).toBeHidden();
      await expect(lightbox(page)).toHaveCount(0);
    },
  );
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test.skip(isPlaceholderRepo, "needs her home page");

  test("the home page is the site as it is, with no intro", { tag: "@smoke" }, async ({ page }) => {
    await page.goto("/");
    await expect(cover(page)).toBeHidden();
    await expect(page.getByRole("main").locator("video")).toHaveCount(1);
  });
});
