import { expect, test } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "../smoke/routes";

// On a phone a gallery row is a stack of lines, each one photo or a pair. A
// first build let a row of four share one 366px line, at 74.7px each (measured):
// the slivers Squarespace showed on House of 2K (69px). The dense rows of
// 2026-12-08 first paired any two neighbours, and a portrait beside a
// landscape came out 100px wide on Borderlands. Geometry, so this is
// scaffold tier.
const dense = [
  "/producing/nba-2k-mart",
  "/producing/borderlands",
  "/producing/amazon-mgm-studios",
  "/producing/adidab",
  "/producing/ho2k",
];
for (const path of dense) {
  test(`${path} at 390: no photo in an uncropped gallery is narrower than a third of the screen`, async ({
    page,
  }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    const widths = await page
      .locator("main [data-slice-type=photo_grid] [role=listitem] button")
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
    expect(widths.length).toBeGreaterThan(4);
    expect(Math.min(...widths)).toBeGreaterThan(390 / 3);
  });
}

// Julia's email of 2026-12-08 asked for more photos on each line and less
// endless scrolling; the operator chose rows of up to six (option C). Her
// three long pages opened on a landscape standing alone at full width; no
// photo opens alone now unless an editor makes it a feature.
for (const path of dense) {
  test(`${path} at 1280: rows hold at least three photos, and the first shares its row`, async ({
    page,
  }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(path);
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    // Per gallery, the photos in each row. A gallery of one photo (Borderlands
    // has one) is a banner, not a row left short.
    const grids = await page
      .locator("main [data-slice-type=photo_grid]")
      .evaluateAll((gs) =>
        gs.map((g) =>
          [...g.querySelectorAll(".media-row")].map(
            (r) => r.querySelectorAll("[role=listitem]").length,
          ),
        ),
      );
    const galleries = grids.filter((rows) => rows.reduce((a, b) => a + b, 0) > 1);
    expect(galleries.length).toBeGreaterThan(0);
    for (const rows of galleries) {
      expect(rows[0], rows.join(",")).toBeGreaterThan(1);
      expect(Math.min(...rows), rows.join(",")).toBeGreaterThanOrEqual(3);
    }
  });
}

// A row of five in the 704px column at 768 left a portrait 69px wide (adidab),
// and at 1024 the rows sized for 1280 left borderlands' narrowest at 119px. So
// between 768 and 1279 each tablet tier packs the gallery again under a
// 120px floor. A one-photo grid is a banner, so only the grids of several
// photos count. Geometry, so scaffold tier.
for (const size of [
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
]) {
  for (const path of dense) {
    test(`${path} at ${size.width}: no photo in an uncropped gallery is narrower than 120px`, async ({
      page,
    }) => {
      test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
      await page.setViewportSize(size);
      await page.goto(path);
      await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
      const widths = await page.locator("main [data-slice-type=photo_grid]").evaluateAll((gs) =>
        gs
          .map((g) =>
            [...g.querySelectorAll("[role=listitem] button")].map(
              (b) => b.getBoundingClientRect().width,
            ),
          )
          .filter((ws) => ws.length > 1)
          .flat(),
      );
      expect(widths.length).toBeGreaterThan(4);
      expect(Math.min(...widths)).toBeGreaterThanOrEqual(120);
    });
  }
}

// Between 768 and 1279 the rows dissolve into tablet tiers, and with them went
// the 80svh cap: Mass Reveal's one 3:2 stood 800px on a 1279×800 screen. Each
// photo carries the cap there. Geometry, so scaffold tier.
for (const size of [
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1279, height: 800 },
]) {
  for (const path of ["/producing/mass-reveal-stream", "/producing/borderlands"]) {
    test(`${path} at ${size.width}×${size.height}: no gallery photo stands taller than 80% of the screen`, async ({
      page,
    }) => {
      test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
      await page.setViewportSize(size);
      await page.goto(path);
      await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
      const heights = await page
        .locator("main [data-slice-type=photo_grid] [role=listitem] button")
        .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
      expect(heights.length).toBeGreaterThan(0);
      expect(Math.max(...heights)).toBeLessThanOrEqual(size.height * 0.8 + 1);
    });
  }
}
