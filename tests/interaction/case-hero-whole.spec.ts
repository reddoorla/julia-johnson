import { expect, test, type Page } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "../smoke/routes";

// A case study's hero shows the whole thumbnail. Her thumbnails are wide
// art with titles baked in, and a forced crop cut them: 4:3 on a phone took
// 12.5% off each side ("DREAM" lost its D), and 21:9 on desktop took the top
// of House of 2K's title and 2K Mart's whole sign (the operator's phone check,
// 2026-12-02). The source's shape is read from the decoded image itself
// (naturalWidth/naturalHeight), not from the page's numbers. Every story is
// found from the Producing grid, so a new one is measured too. Geometry, so
// this is scaffold tier.

async function caseStudies(page: Page) {
  await page.goto("/producing");
  const hrefs = await page
    .locator("main a[href^='/producing/']")
    .evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href")!))]);
  return hrefs;
}

async function measureHero(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
  return page.evaluate(async () => {
    const img = document.querySelector<HTMLImageElement>("main header img")!;
    await img.decode();
    await document.fonts.ready;
    const r = img.getBoundingClientRect();
    const h1 = document.querySelector("h1")!.getBoundingClientRect();
    return {
      box: r.width / r.height,
      file: img.naturalWidth / img.naturalHeight,
      height: r.height,
      h1Bottom: h1.bottom,
    };
  });
}

for (const size of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test(`every case study at ${size.width}×${size.height}: the hero's box has its image's shape`, async ({
    page,
  }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    await page.setViewportSize(size);
    const paths = await caseStudies(page);
    // A pass needs stories measured: seven today.
    expect(paths.length).toBeGreaterThan(0);
    for (const path of paths) {
      const m = await measureHero(page, path);
      // Within 1%: 4:3 around a 16:9 image is off by 25%, 21:9 by 31%.
      expect(Math.abs(m.box / m.file - 1), `${path}: box ${m.box} vs file ${m.file}`).toBeLessThan(
        0.01,
      );
      expect(m.height, path).toBeLessThanOrEqual(size.height);
      // On a phone the title stays on the first screen, as it was.
      if (size.width < 768) expect(m.h1Bottom, path).toBeLessThanOrEqual(size.height);
    }
  });
}
