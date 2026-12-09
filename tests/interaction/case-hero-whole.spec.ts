import { expect, test, type Page } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "../smoke/routes";

// On a phone a case study's hero shows the whole thumbnail. Her thumbnails
// are wide art with titles baked in, and a forced crop cut them: 4:3 on a
// phone took 12.5% off each side ("DREAM" lost its D), and 21:9 on desktop
// took the top of House of 2K's title and 2K Mart's whole sign (the
// operator's phone check, 2026-12-02). From md the hero fills the header's
// width at 2:1, cropped from the bottom only (the operator, 2026-12-08: no
// dark bands either side). The source's shape is read from the decoded image
// itself (naturalWidth/naturalHeight), not from the page's numbers. Every
// story is found from the Producing grid, so a new one is measured too.
// Geometry, so this is scaffold tier.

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
    const style = getComputedStyle(img);
    return {
      box: r.width / r.height,
      file: img.naturalWidth / img.naturalHeight,
      width: r.width,
      height: r.height,
      header: img.closest("header")!.getBoundingClientRect().width,
      fit: style.objectFit,
      position: style.objectPosition,
      h1Bottom: h1.bottom,
    };
  });
}

test("every case study at 390×844: the hero's box has its image's shape", async ({ page }) => {
  test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
  await page.setViewportSize({ width: 390, height: 844 });
  const paths = await caseStudies(page);
  // A pass needs stories measured: seven today.
  expect(paths.length).toBeGreaterThan(0);
  for (const path of paths) {
    const m = await measureHero(page, path);
    // Within 1%: 4:3 around a 16:9 image is off by 25%.
    expect(Math.abs(m.box / m.file - 1), `${path}: box ${m.box} vs file ${m.file}`).toBeLessThan(
      0.01,
    );
    expect(m.height, path).toBeLessThanOrEqual(844);
    // On a phone the title stays on the first screen, as it was.
    expect(m.h1Bottom, path).toBeLessThanOrEqual(844);
  }
});

for (const size of [
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
]) {
  test(`every case study at ${size.width}×${size.height}: the hero fills the header, cropped from the bottom`, async ({
    page,
  }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    await page.setViewportSize(size);
    const paths = await caseStudies(page);
    expect(paths.length).toBeGreaterThan(0);
    for (const path of paths) {
      const m = await measureHero(page, path);
      // No dark band either side: the picture is the header's full width.
      expect(Math.abs(m.width - m.header), `${path}: ${m.width} of ${m.header}`).toBeLessThan(1);
      // Cropped, never letterboxed, and never from the top, where House of
      // 2K's title and 2K Mart's sign sit.
      expect(m.fit, path).toBe("cover");
      expect(m.position.split(" ")[1], path).toBe("0%");
      // At most a quarter of a 3:2 goes: the box is no wider than 2:1.
      expect(m.box, path).toBeLessThanOrEqual(2.01);
    }
  });
}
