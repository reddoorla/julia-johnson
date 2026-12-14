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
    // What of the picture an ancestor lets show: its box, cut by every
    // ancestor that clips. An ancestor clips when its overflow is not
    // visible, or when its clip-path is set, or when its contain includes
    // paint (both clip on both axes). Measuring the <img> alone could not see
    // a future overflow-hidden with a max height on the <header> cropping it
    // (#61).
    let shown = { top: r.top, right: r.right, bottom: r.bottom, left: r.left };
    for (let el = img.parentElement; el && el !== document.body; el = el.parentElement) {
      const cs = getComputedStyle(el);
      const b = el.getBoundingClientRect();
      const boxClips = cs.clipPath !== "none" || cs.contain.includes("paint");
      if (boxClips || cs.overflowX !== "visible") {
        shown = {
          ...shown,
          left: Math.max(shown.left, b.left),
          right: Math.min(shown.right, b.right),
        };
      }
      if (boxClips || cs.overflowY !== "visible") {
        shown = {
          ...shown,
          top: Math.max(shown.top, b.top),
          bottom: Math.min(shown.bottom, b.bottom),
        };
      }
    }
    return {
      shownWidth: Math.max(0, shown.right - shown.left),
      shownHeight: Math.max(0, shown.bottom - shown.top),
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
    // No ancestor crops the picture.
    expect(m.shownHeight, `${path}: shown ${m.shownHeight} of ${m.height}`).toBeGreaterThan(
      m.height - 1,
    );
    expect(m.shownWidth, path).toBeGreaterThan(m.width - 1);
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
      // No ancestor crops the picture's box further.
      expect(m.shownHeight, `${path}: shown ${m.shownHeight} of ${m.height}`).toBeGreaterThan(
        m.height - 1,
      );
      expect(m.shownWidth, path).toBeGreaterThan(m.width - 1);
    }
  });
}

// The phone cap: a hero is never taller than 72svh. No thumbnail is portrait
// today, so no story reaches that term and removing it went unnoticed (#61).
// One story's thumbnail is rewritten to a fixed tall shape, 1:3 (1000×3000),
// in its page data (as photo-viewer-fit.spec.ts writes a caption), in both
// places the page reads it: the serialized data hydration uses, and the
// server-rendered --r on the <img>. From md there is no height cap since
// #109: the hero fills the header's width at 2:1, which the test above holds.
test("at 390×844 a portrait thumbnail's hero stays within 72svh, whole", async ({ page }) => {
  test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
  const viewport = { width: 390, height: 844 };
  await page.setViewportSize(viewport);
  const path = "/producing/ho2k";
  const tall = { width: 1000, height: 3000 };
  await page.route(`**${path}`, async (route) => {
    const res = await route.fetch();
    const html = await res.text();
    const m = html.match(/thumbnail:\{dimensions:\{width:(\d+),height:(\d+)\}/);
    expect(m, "the page data names its thumbnail's dimensions").not.toBeNull();
    const [w, h] = [Number(m![1]), Number(m![2])];
    const body = html
      .replace(m![0], `thumbnail:{dimensions:{width:${tall.width},height:${tall.height}}`)
      .replace(`--r: ${w / h}`, `--r: ${tall.width / tall.height}`);
    expect(body, "the rewrite took").not.toBe(html);
    await route.fulfill({ response: res, body });
  });
  const m = await measureHero(page, path);
  // The box is portrait now (the file is not, so the shape is read from the box).
  expect(m.box, "the rewrite reached the hero").toBeLessThan(1);
  const cap = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.height = "72svh";
    document.body.append(probe);
    const px = probe.getBoundingClientRect().height;
    probe.remove();
    return px;
  });
  // Without the cap the box would be the column's full width at 1:3, which
  // must exceed 72svh of the viewport, or this test passes vacuously.
  const uncapped = m.header * (tall.height / tall.width);
  expect(
    uncapped,
    `uncapped height ${uncapped} must exceed 72% of the ${viewport.height}px viewport (${0.72 * viewport.height})`,
  ).toBeGreaterThan(0.72 * viewport.height);
  expect(m.height, `${m.height} against 72svh = ${cap}`).toBeLessThanOrEqual(cap + 1);
  // Whole: object-contain on a box of its declared shape, and nothing crops it.
  expect(m.fit).toBe("contain");
  expect(m.shownHeight).toBeGreaterThan(m.height - 1);
});
