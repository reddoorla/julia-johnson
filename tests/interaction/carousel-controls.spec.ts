import { expect, test } from "@playwright/test";
import {
  HYDRATED,
  HYDRATION_TIMEOUT,
  asReturningVisitor,
  isPlaceholderRepo,
} from "../smoke/routes";
import { withDefaultFontSize } from "./font-size";

// Scaffold tier (geometry): the carousel on Amazon's page.
test.skip(isPlaceholderRepo, "needs the Prismic repository wired");

const open = async (page: import("@playwright/test").Page, width: number, height: number) => {
  await asReturningVisitor(page);
  await page.setViewportSize({ width, height });
  await page.goto("/producing/amazon-mgm-studios");
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
  await page.evaluate(() => document.fonts.ready);
  const carousel = page.locator("[aria-roledescription=carousel]");
  await carousel.scrollIntoViewIfNeeded();
  return carousel;
};

// reddoorla/julia-johnson#141: at phone widths with a 24px default the row
// wrapped before Next, which sat alone under Previous and the dots.
for (const [width, size] of [
  [320, 24],
  [360, 24],
  [390, 24],
  [412, 24],
  // At a 32px default the smallest screens hold one dot between the arrows.
  [320, 32],
  [390, 32],
  [390, 16],
  [1280, 16],
] as const)
  test(`at ${width} with a ${size}px default, the arrows stand either side of the dots`, async ({
    page,
    browserName,
  }) => {
    await withDefaultFontSize(page, browserName, size);
    const carousel = await open(page, width, 800);
    const box = async (name: string) =>
      (await carousel.getByRole("button", { name, exact: true }).boundingBox())!;
    const [prev, next] = [await box("Previous slide"), await box("Next slide")];
    // Four on a phone; three from 768px, where two slides share the row.
    const count = await carousel.getByRole("button", { name: /^Go to slide/ }).count();
    expect(count).toBe(width < 768 ? 4 : 3);
    const dots = await Promise.all(
      Array.from({ length: count }, (_, i) => box(`Go to slide ${i + 1}`)),
    );
    const row = (await carousel.boundingBox())!;
    const seen = JSON.stringify({ prev, next, dots, row });
    expect(Math.abs(prev.y - next.y), seen).toBeLessThanOrEqual(1);
    for (const d of dots) {
      expect(d.x, seen).toBeGreaterThanOrEqual(prev.x + prev.width);
      expect(d.x + d.width, seen).toBeLessThanOrEqual(next.x);
    }
    // Beside them, not at the row's ends.
    if (size === 16)
      expect(next.x - Math.max(...dots.map((d) => d.x + d.width)), seen).toBeLessThanOrEqual(17);
    // Centred: as much room left of Previous as right of Next.
    expect(
      Math.abs(prev.x - row.x - (row.x + row.width - next.x - next.width)),
      seen,
    ).toBeLessThanOrEqual(1);
  });

// #181: the claim in `sizes` is a guess at the layout, so it is held to the
// width a slide is drawn at: never short of it, and at most 5% over.
// At 1920 with a 24px default too: the band's cap is in rem.
for (const [width, size] of [
  [390, 16],
  [900, 16],
  [1280, 16],
  [1920, 16],
  [1920, 24],
] as const)
  test(`at ${width} with a ${size}px default, a slide's sizes match the width it is drawn at`, async ({
    page,
    browserName,
  }) => {
    await withDefaultFontSize(page, browserName, size);
    const carousel = await open(page, width, 800);
    const m = await carousel
      .locator("img")
      .first()
      .evaluate((img: HTMLImageElement) => {
        const probe = new Image();
        // The browser resolves `sizes` itself: a 1000w candidate's natural
        // width is the size it was given.
        const c = document.createElement("canvas");
        c.width = c.height = 1000;
        probe.srcset = `${c.toDataURL()} 1000w`;
        probe.sizes = img.sizes;
        return probe
          .decode()
          .then(() => ({ claimed: probe.naturalWidth, drawn: img.getBoundingClientRect().width }));
      });
    expect(m.claimed, JSON.stringify(m)).toBeGreaterThanOrEqual(Math.floor(m.drawn));
    expect(m.claimed, JSON.stringify(m)).toBeLessThanOrEqual(m.drawn * 1.05);
  });
