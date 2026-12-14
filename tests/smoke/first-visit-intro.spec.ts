import { expect, test, type Page } from "@playwright/test";
import { MARK_FAMILY, MARK_FONT_ATTR } from "../../src/lib/intro/first-visit-script.js";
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
      // Drawn: the head script saw the face load and opened the gate. The
      // attribute, not the mark's visibility, which ends with the cover
      // (#82 review, round 4).
      await expect(page.locator("html")).toHaveAttribute(MARK_FONT_ATTR, "");
      await expect(mark).toHaveText("JJ");
      expect(await faceOf(mark)).toEqual({ family: MARK_FAMILY, loaded: true });
      const faces = await page.evaluate(
        (family) =>
          [...document.fonts]
            .filter((f) => f.family.replace(/["']/g, "") === family)
            .map((f) => f.display),
        MARK_FAMILY,
      );
      // The face can be listed twice (seen once in five `pnpm verify` runs on
      // the preview build, 2026-12-07): every copy must block.
      expect(faces.length).toBeGreaterThan(0);
      expect(new Set(faces)).toEqual(new Set(["block"]));
    },
  );

  // `block` holds only while the face loads; once its file fails (iOS
  // Lockdown Mode, a font blocker, a 404) the browser would draw "JJ" in the
  // fallback at once. The head script gates the mark on the face, so the
  // cover shows its ground instead (#82 review, round 2; the operator,
  // 2026-12-07). The app's scripts are refused too, so the head script's cover
  // stands until its failsafe and the check has a cover to look at.
  test(
    "with its face blocked, the cover never draws JJ in a fallback font",
    { tag: "@smoke" },
    async ({ page }) => {
      await page.route("**/fonts/jj-display.woff2", (r) => r.abort());
      // Every script the page asks for, on dev and preview alike; the head
      // script is inline, so it still runs. Not by path: on preview the
      // stylesheet that declares "JJ Mark" is under /_app/ too.
      await page.route("**/*", (r) =>
        r.request().resourceType() === "script" ? r.abort() : r.fallback(),
      );
      await page.goto("/");
      await expect(page.locator(HYDRATED)).not.toBeAttached();
      await expect
        .poll(() =>
          page.evaluate(
            (family) =>
              [...document.fonts]
                .filter((f) => f.family.replace(/["']/g, "") === family)
                .map((f) => f.status),
            MARK_FAMILY,
          ),
        )
        .toContain("error");
      // One reading, not a retrying assertion: a retry would wait out the
      // failsafe and pass on a cover that has gone.
      const shown = await page.evaluate(() => {
        const cover = document.querySelector("[data-intro-cover]");
        const mark = cover?.querySelector("[data-jj-mark]");
        const seen = (e: Element | null | undefined) =>
          !!e?.checkVisibility({ visibilityProperty: true });
        return { cover: seen(cover), mark: seen(mark) };
      });
      expect(shown).toEqual({ cover: true, mark: false });
      await expect(page.locator("html")).not.toHaveAttribute(MARK_FONT_ATTR, /.*/);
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

  // Closed by its ✕, the next Tab starts at the top. The Escape case raced a
  // clock: a Tab within about 20ms of an instant close is lost
  // (reddoorla/julia-johnson#67), and under load the gate's Tab landed in
  // that window once (#136). It runs nightly now
  // (first-visit-intro-nightly.spec.ts); the ✕ loses no Tab (0 of 40, #67).
  test(
    "after it closes, the next Tab starts at the top of the page",
    { tag: "@smoke" },
    async ({ page }) => {
      await reachLightbox(page);
      await lightbox(page).getByRole("button", { name: "Close" }).click();
      await expect(lightbox(page)).toHaveCount(0);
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
