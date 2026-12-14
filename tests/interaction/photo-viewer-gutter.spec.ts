import { expect, test, type Page } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "../smoke/routes";

// reddoorla/julia-johnson#13: with classic scrollbars, the root's reserved
// gutter (`scrollbar-gutter: stable`, app.css) stopped the full-screen
// viewer 15px short of the right edge, its controls 7.5px off centre and a
// strip of the page beside it. Playwright hides scrollbars in headless
// Chromium; without its `--hide-scrollbars` Chromium on Linux draws 15px
// classic ones, which is exactly the issue's condition. Geometry, so
// scaffold tier.
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

const PATH = "/producing/amazon-mgm-studios";

async function open(page: Page, caption?: string) {
  if (caption)
    await page.route(`**${PATH}`, async (route) => {
      const res = await route.fetch();
      const body = (await res.text()).replaceAll(
        "caption:null",
        `caption:${JSON.stringify(caption)}`,
      );
      await route.fulfill({ response: res, body });
    });
  await page.goto(PATH);
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
  // The instrument first: a pass with no gutter would prove nothing.
  const gutter = await page.evaluate(() => innerWidth - document.documentElement.clientWidth);
  expect(gutter, "classic scrollbars, so a gutter is reserved").toBeGreaterThan(0);
  const navLink = page.getByRole("navigation").first().getByRole("link").first();
  const navBefore = (await navLink.boundingBox())!.x;
  await page.addStyleTag({
    content: "*,*::before,*::after{transition:none!important;animation:none!important;}",
  });
  const viewer = page.getByRole("dialog", { name: "Photo viewer" });
  await expect(async () => {
    await page
      .getByRole("button", { name: /^Open larger:/ })
      .nth(2)
      .click();
    await expect(viewer).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 20000 });
  // The page behind does not move as the viewer opens (round 5 of #10).
  expect((await navLink.boundingBox())!.x).toBe(navBefore);
  return viewer;
}

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 844, height: 390 },
]) {
  test.describe(`${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });
    test(`${PATH}: the gutter is the viewer's black, and the photo and arrows sit centred on the screen`, async ({
      page,
    }) => {
      test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
      const viewer = await open(page);
      await expect
        .poll(() => viewer.locator("figure img").evaluate((el: HTMLImageElement) => el.complete))
        .toBe(true);
      const m = await viewer.evaluate((d) => {
        const r = (s: string) => d.querySelector(s)!.getBoundingClientRect();
        return {
          width: innerWidth,
          // What the gutter shows: the root's background, once it has one.
          gutter: getComputedStyle(document.documentElement).backgroundColor,
          ground: getComputedStyle(d).backgroundColor,
          prevLeft: r('[aria-label="Previous photo"]').left,
          nextRight: r('[aria-label="Next photo"]').right,
          photo: (r("figure img").left + r("figure img").right) / 2,
        };
      });
      expect(m.gutter, JSON.stringify(m)).toBe(m.ground);
      expect(Math.abs(m.prevLeft - (m.width - m.nextRight)), JSON.stringify(m)).toBeLessThan(1);
      expect(Math.abs(m.photo - m.width / 2), JSON.stringify(m)).toBeLessThan(1);
    });
  });
}

// With a caption a short screen's dialog scrolls, with its own scrollbar at
// the right: Next and the ✕ stay clear of it (round 6 of #10 found Next 3px
// inside the gutter strip, its focus ring cut off).
test.describe("844×390 with a caption", () => {
  test.use({ viewport: { width: 844, height: 390 }, bypassCSP: true });
  test(`${PATH}: Next and the ✕ stay clear of the dialog's scrollbar`, async ({ page }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    const viewer = await open(page, "The crowd at the reveal, an hour before the doors opened.");
    const m = await viewer.evaluate((d) => ({
      scrolls: d.scrollHeight > d.clientHeight,
      inside: d.getBoundingClientRect().left + d.clientWidth,
      next: d.querySelector('[aria-label="Next photo"]')!.getBoundingClientRect().right,
      close: d.querySelector('[aria-label="Close"]')!.getBoundingClientRect().right,
    }));
    expect(m.scrolls, "the caption makes the dialog scroll").toBe(true);
    // The focus ring reaches 8px past the control (2px offset, 6px halo).
    expect(m.next + 8, JSON.stringify(m)).toBeLessThanOrEqual(m.inside);
    expect(m.close + 8, JSON.stringify(m)).toBeLessThanOrEqual(m.inside);
  });
});
