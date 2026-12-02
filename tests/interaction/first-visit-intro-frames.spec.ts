import { expect, test, type Page } from "@playwright/test";
import { isPlaceholderRepo, HYDRATION_TIMEOUT } from "../smoke/routes";

// The first-visit intro, as built (scaffold tier: frames, geometry, timing).
// The gate (tests/smoke/first-visit-intro.spec.ts) holds what a visitor would
// call a bug; this holds how it was drawn: the site never shows between the
// mark and the reel, the page behind cannot scroll, the reel stops the moment
// a close begins, and the reel and its button fit the screen.

/** Per frame, from before the first paint: is the cover up, and how opaque is
 *  the lightbox. */
async function watchFrames(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __f: { cover: boolean; box: number | null }[] };
    w.__f = [];
    const tick = () => {
      const c = document.querySelector("[data-intro-cover]");
      const d = document.querySelector<HTMLDialogElement>("dialog");
      w.__f.push({
        cover: !!c && getComputedStyle(c).display !== "none",
        box: d?.open ? +getComputedStyle(d).opacity : null,
      });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

for (const size of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
  { width: 1280, height: 720 },
]) {
  test(`at ${size.width}×${size.height} the site never shows between the mark and the reel, and the reel and Play fit`, async ({
    page,
  }) => {
    test.skip(isPlaceholderRepo, "needs her home page");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize(size);
    await watchFrames(page);
    await page.goto("/");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: HYDRATION_TIMEOUT });
    await expect.poll(() => dialog.evaluate((d) => +getComputedStyle(d).opacity)).toBe(1);
    const frames = await page.evaluate(
      () => (window as unknown as { __f: { cover: boolean; box: number | null }[] }).__f,
    );
    // From the first frame with the cover up (frames before <body> has
    // parsed paint nothing at all), it stays up until the lightbox is opaque.
    const first = frames.findIndex((f) => f.cover);
    expect(first).toBeGreaterThanOrEqual(0);
    const gaps = frames.slice(first).filter((f) => !f.cover && (f.box === null || f.box < 1));
    expect(gaps).toEqual([]);

    const video = (await dialog.locator("video").boundingBox())!;
    const play = (await dialog.getByRole("button", { name: "Play" }).boundingBox())!;
    expect(video.y).toBeGreaterThanOrEqual(0);
    expect(play.y).toBeGreaterThanOrEqual(video.y + video.height);
    expect(play.y + play.height).toBeLessThanOrEqual(size.height);
    expect(video.x).toBeGreaterThanOrEqual(0);
    expect(video.x + video.width).toBeLessThanOrEqual(size.width);
  });
}

test("the page behind does not scroll while the reel is up", async ({ page }) => {
  test.skip(isPlaceholderRepo, "needs her home page");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("dialog")).toBeVisible({ timeout: HYDRATION_TIMEOUT });
  expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).toBe("hidden");
  await page.mouse.wheel(0, 600);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("a click outside stops the reel as the fade begins", async ({ page }) => {
  test.skip(isPlaceholderRepo, "needs her home page");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible({ timeout: HYDRATION_TIMEOUT });
  await dialog.getByRole("button", { name: "Play" }).click();
  await expect(dialog.getByRole("button", { name: "Pause" })).toBeVisible();
  const video = await dialog.locator("video").elementHandle();
  await page.mouse.click(8, 792);
  // Still in the document, mid-fade, and already paused.
  expect(await video!.evaluate((v: HTMLVideoElement) => [v.isConnected, v.paused])).toEqual([
    true,
    true,
  ]);
});
