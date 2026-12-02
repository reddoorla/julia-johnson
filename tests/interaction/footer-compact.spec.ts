import { expect, test } from "@playwright/test";
import {
  HYDRATED,
  HYDRATION_TIMEOUT,
  isPlaceholderRepo,
  asReturningVisitor,
} from "../smoke/routes";

// The UX pass (d): the footer goes to her black, and one compact row from md,
// so a short laptop gives the height back to the home reel. Before, the
// 259px forest footer took a third of a 1366×768 screen and the reel was
// 512px wide there (#5's note). Geometry and computed colour, so scaffold tier.
for (const size of [
  { width: 1366, height: 768 },
  { width: 1280, height: 720 },
  { width: 1024, height: 700 },
  { width: 768, height: 1024 },
]) {
  test(`/ at ${size.width}×${size.height}: the footer is one black row and the reel takes the height`, async ({
    page,
  }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    await page.setViewportSize(size);
    await asReturningVisitor(page);
    await page.goto("/");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    await expect(page.locator("main video")).toBeVisible();
    const m = await page.evaluate(() => {
      const footer = document.querySelector("footer")!;
      const mark = footer.querySelector('a[aria-label="Julia Johnson, home"]')!;
      const credit = footer.querySelector('[data-testid="site-credit"]')!;
      const social = footer.querySelector("ul a")!;
      const mid = (el: Element) => {
        const r = el.getBoundingClientRect();
        return r.top + r.height / 2;
      };
      return {
        height: footer.getBoundingClientRect().height,
        // One row: the mark, the credit and a social link share a centre line.
        rowSpread:
          Math.max(mid(mark), mid(credit), mid(social)) -
          Math.min(mid(mark), mid(credit), mid(social)),
        footerBg: getComputedStyle(footer).backgroundColor,
        bodyBg: getComputedStyle(document.body).backgroundColor,
        video: document.querySelector("main video")!.getBoundingClientRect().width,
      };
    });
    expect(m.footerBg, JSON.stringify(m)).toBe(m.bodyBg);
    expect(m.rowSpread, JSON.stringify(m)).toBeLessThanOrEqual(4);
    expect(m.height, JSON.stringify(m)).toBeLessThanOrEqual(96);
    if (size.width === 1366) expect(m.video, JSON.stringify(m)).toBeGreaterThanOrEqual(700);
  });
}

// Below md it wraps: the mark and socials on one line, the rights line under.
test("/ at 390: the footer wraps to two rows and stays short", async ({ page }) => {
  test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
  await page.setViewportSize({ width: 390, height: 844 });
  await asReturningVisitor(page);
  await page.goto("/");
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
  const m = await page.evaluate(() => {
    const footer = document.querySelector("footer")!;
    const mark = footer
      .querySelector('a[aria-label="Julia Johnson, home"]')!
      .getBoundingClientRect();
    const social = footer.querySelector("ul")!.getBoundingClientRect();
    const credit = footer.querySelector('[data-testid="site-credit"]')!.getBoundingClientRect();
    return {
      height: footer.getBoundingClientRect().height,
      sameLine: Math.abs(mark.top + mark.height / 2 - (social.top + social.height / 2)),
      creditBelow: credit.top - Math.max(mark.bottom, social.bottom),
      right: footer.getBoundingClientRect().right,
      creditRight: credit.right,
    };
  });
  expect(m.sameLine, JSON.stringify(m)).toBeLessThanOrEqual(4);
  expect(m.creditBelow, JSON.stringify(m)).toBeGreaterThanOrEqual(0);
  expect(m.creditRight, JSON.stringify(m)).toBeLessThanOrEqual(m.right);
  expect(m.height, JSON.stringify(m)).toBeLessThanOrEqual(170);
});
