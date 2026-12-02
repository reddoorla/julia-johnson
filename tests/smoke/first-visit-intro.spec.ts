import { expect, test, type Page } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "./routes";

// The first-visit intro (FirstVisitIntro.svelte; the operator, 2026-12-02): the
// first visit to the home page opens on the JJ mark, then her reel in a
// lightbox with one Play button outside the frame. Remembered in the browser.
// A visitor would call each of these a bug: an intro that comes back every
// visit, or on a page that is not home; a reel with the browser's controls or
// no way to pause; a lightbox that cannot be left by a click outside, Escape
// or a visible close; focus left outside the dialog; a page covered for good
// when the app fails to load; and, without JavaScript, anything but the site.

const lightbox = (page: Page) => page.getByRole("dialog");
const cover = (page: Page) => page.locator("[data-intro-cover]");

async function reachLightbox(page: Page) {
  await page.goto("/");
  await expect(lightbox(page)).toBeVisible({ timeout: HYDRATION_TIMEOUT });
}

test.describe("the first-visit intro", () => {
  test.skip(isPlaceholderRepo, "needs her home page and its reel");

  test(
    "opens on the mark, then the reel with Play focused outside the frame, and no native controls",
    { tag: "@smoke" },
    async ({ page }) => {
      await page.goto("/");
      await expect(cover(page)).toBeVisible();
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
    "a click outside the reel closes it, stops it, and leaves the home page as it is",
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
        .getByRole("link", { name: "Julia Johnson, home" })
        .click();
      await expect(page).toHaveURL(/\/$/);
      await expect(cover(page)).toBeHidden();
      await expect(lightbox(page)).toHaveCount(0);
    },
  );

  test("with reduced motion the mark does not move", { tag: "@smoke" }, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(cover(page)).toBeVisible();
    const running = await cover(page)
      .locator("img")
      .evaluate((img) => img.getAnimations().length);
    expect(running).toBe(0);
    await expect(lightbox(page)).toBeVisible({ timeout: HYDRATION_TIMEOUT });
  });

  test(
    "if the app never loads, the cover lifts and the site shows",
    { tag: "@smoke" },
    async ({ page }) => {
      // Every module the app is built from, refused: the head script runs,
      // nothing takes the cover over.
      await page.route(/\/(_app|node_modules|src|@vite|@fs|\.svelte-kit)\//, (r) => r.abort());
      await page.goto("/");
      await expect(cover(page)).toBeVisible();
      await expect(cover(page)).toBeHidden({ timeout: 10_000 });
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
