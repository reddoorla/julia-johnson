import { expect, test } from "@playwright/test";
import {
  HYDRATED,
  HYDRATION_TIMEOUT,
  isPlaceholderRepo,
  asReturningVisitor,
} from "../smoke/routes";

// The home page is one screen (the operator, 2026-12-01): nav, reel and
// footer fit without a scroll. From md up the reel's frame takes its width
// from the window's height; below md the stacked page already fits a phone.
// Geometry, so this is scaffold tier: jsdom performs no layout.
for (const size of [
  { width: 1920, height: 1080 },
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
  // Browser windows, not screens: a 1366×768 laptop leaves about 657px, and
  // review round 1 measured the first floor overflowing there by 71px.
  { width: 1366, height: 657 },
  { width: 1280, height: 720 },
  { width: 1024, height: 700 },
  // An md width where the md budget (17.5rem), not the window's width,
  // sets the reel: review round 2 found no case covering it.
  { width: 1000, height: 640 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
]) {
  test(`/ at ${size.width}×${size.height} fits one screen, reel and footer in view`, async ({
    page,
  }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    await page.setViewportSize(size);
    await asReturningVisitor(page);
    await page.goto("/");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    // Positive evidence that the reel is on the page, so "fits" cannot pass
    // because the reel failed to render.
    await expect(page.locator("main video")).toBeVisible();
    const m = await page.evaluate(() => {
      return {
        // body scrolls (app.css), but html stays visible, so the overflow
        // reaches the viewport and html's scrollHeight carries it.
        overflow: document.documentElement.scrollHeight - innerHeight,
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

// A portrait screen centres the reel in the space between the nav and the
// footer, as a phone does: from md the reel's width is set from the height,
// which fills a landscape screen, but a portrait tablet is width-bound and
// left the reel at the top with about 450px of black under it at 768×1024
// (reddoorla/julia-johnson#37). Geometry, so scaffold tier.
for (const size of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 820, height: 1180 },
]) {
  test(`/ at ${size.width}×${size.height}: the reel is centred between the nav and the footer`, async ({
    page,
  }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    await page.setViewportSize(size);
    await asReturningVisitor(page);
    await page.goto("/");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    await expect(page.locator("main video")).toBeVisible();
    const m = await page.evaluate(() => {
      const reel = document.querySelector("main video")!.getBoundingClientRect();
      return {
        above: reel.top - document.querySelector("nav")!.getBoundingClientRect().bottom,
        below: document.querySelector("footer")!.getBoundingClientRect().top - reel.bottom,
      };
    });
    // Positive evidence: there is room to centre in, so equal gaps are not
    // two zeros.
    expect(m.above + m.below, JSON.stringify(m)).toBeGreaterThan(200);
    expect(Math.abs(m.above - m.below), JSON.stringify(m)).toBeLessThanOrEqual(4);
  });
}
