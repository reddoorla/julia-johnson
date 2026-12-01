import { expect, test } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "../smoke/routes";

// The home page is one screen (the operator, 2026-12-01): nav, reel and
// footer fit without a scroll. From md up the reel's frame takes its width
// from the screen's height; below md the stacked page already fits a phone.
// Geometry, so this is scaffold tier: jsdom performs no layout.
for (const size of [
  { width: 1920, height: 1080 },
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
]) {
  test(`/ at ${size.width}×${size.height} fits one screen, reel and footer in view`, async ({
    page,
  }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    await page.setViewportSize(size);
    await page.goto("/");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    // Positive evidence that the reel is on the page, so "fits" cannot pass
    // because the reel failed to render.
    await expect(page.locator("main video")).toBeVisible();
    const m = await page.evaluate(() => {
      const scroller =
        document.body.scrollHeight > innerHeight ? document.body : document.documentElement;
      return {
        overflow:
          Math.max(document.documentElement.scrollHeight, scroller.scrollHeight) - innerHeight,
        videoWidth: document.querySelector("main video")!.getBoundingClientRect().width,
        footerBottom: document.querySelector("footer")!.getBoundingClientRect().bottom,
        innerHeight,
      };
    });
    expect(m.overflow, JSON.stringify(m)).toBeLessThanOrEqual(1);
    expect(m.footerBottom, JSON.stringify(m)).toBeLessThanOrEqual(m.innerHeight + 1);
    expect(m.videoWidth, JSON.stringify(m)).toBeGreaterThan(300);
  });
}
