import { expect, test, type Locator, type Page } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "../smoke/routes";

// The photo viewer's Previous/Next must be in view without the visitor
// scrolling. Review round 2 of #3 measured them at y=800 on a 1440×900 screen,
// below the old white Modal panel (at most 90vh). The viewer is now a
// full-screen <dialog> (PhotoViewer.svelte, #10); with no scrolling panel
// inside it, the loop below finds the dialog itself and measures its overflow.
// Geometry, so this is scaffold tier: jsdom performs no layout.

for (const size of [
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
  { width: 320, height: 568 },
]) {
  // Amazon's photos are all landscape; nba-2k-mart opens on a portrait. On a
  // desktop screen a portrait's height is what the viewer's cap bounds (a
  // missing cap fails nba-2k-mart at 1440 and 1280, and no amazon case).
  for (const path of ["/producing/amazon-mgm-studios", "/producing/nba-2k-mart"]) {
    test(`${path} at ${size.width}×${size.height}: the viewer's arrows are in view unscrolled`, async ({
      page,
    }) => {
      test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
      await page.setViewportSize(size);
      await page.goto(path);
      await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
      const opener = page.getByRole("button", { name: /^Open larger:/ }).first();
      const viewer = page.getByRole("dialog", { name: "Photo viewer" });
      await expect(async () => {
        await opener.click();
        await expect(viewer).toBeVisible({ timeout: 1000 });
      }).toPass({ timeout: 20000 });
      const img = viewer.locator("figure img");
      await expect(img).toBeVisible();
      // A broken image is also `complete`, and collapses so that anything
      // fits: require real pixels, so a pass means the cap was exercised.
      await expect
        .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
        .toBe(true);
      // nba-2k-mart is here for its portrait: if the gallery is reordered, say so.
      if (path === "/producing/nba-2k-mart")
        expect(
          await img.evaluate((el: HTMLImageElement) => el.naturalHeight > el.naturalWidth),
        ).toBe(true);
      const fit = await viewer.evaluate((dialog) => {
        const next = dialog.querySelector('[aria-label="Next photo"]')!.getBoundingClientRect();
        // The nearest overflow-y:auto ancestor of the arrows: the <dialog> itself.
        let panel = dialog.querySelector('[aria-label="Next photo"]')!.parentElement!;
        while (panel !== dialog && getComputedStyle(panel).overflowY !== "auto")
          panel = panel.parentElement!;
        const box = panel.getBoundingClientRect();
        return {
          nextBottom: next.bottom,
          panelBottom: box.bottom,
          overflow: panel.scrollHeight - panel.clientHeight,
          viewport: innerHeight,
        };
      });
      expect(fit.overflow, JSON.stringify(fit)).toBeLessThanOrEqual(1);
      expect(fit.nextBottom, JSON.stringify(fit)).toBeLessThanOrEqual(fit.panelBottom);
      expect(fit.nextBottom, JSON.stringify(fit)).toBeLessThanOrEqual(fit.viewport);
    });
  }
}

// 400% zoom on a 1280×800 screen is a 320×200 viewport. Sharing 200px between
// the bar, the photo and a caption left the photo 35×52px (review round 1 of
// #10); on a short screen the photo takes the full height and the viewer
// scrolls to the rest.
test("/producing/nba-2k-mart at 320×200 (400% zoom): the photo keeps the screen's height", async ({
  page,
}) => {
  test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
  await page.setViewportSize({ width: 320, height: 200 });
  // Its first photo is a portrait, so the screen's height is what bounds it.
  await page.goto("/producing/nba-2k-mart");
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
  const opener = page.getByRole("button", { name: /^Open larger:/ }).first();
  const viewer = page.getByRole("dialog", { name: "Photo viewer" });
  await expect(async () => {
    await opener.click();
    await expect(viewer).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 20000 });
  const img = viewer.locator("figure img");
  await expect
    .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
    .toBe(true);
  expect(await img.evaluate((el: HTMLImageElement) => el.naturalHeight > el.naturalWidth)).toBe(
    true,
  );
  const h = await img.evaluate((el) => el.getBoundingClientRect().height);
  expect(h).toBeGreaterThanOrEqual(200 * 0.9);
});

// A landscape phone opened the viewer scrolled 120px down, with the ✕ and the
// photo's top off screen (review round 2 of #10); round 3 then left Next and
// the photo's foot off screen; round 4 found a tap on the band over the
// photo's top closed the viewer, and a wheel turn scrolled the ✕ away.
for (const viewport of [
  { width: 667, height: 375 },
  { width: 844, height: 390 },
  { width: 320, height: 200 },
]) {
  const { width: w, height: h } = viewport;
  test.describe(`on a short screen, ${w}×${h}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });
    test("/producing/amazon-mgm-studios: the viewer opens at its top, every control and the whole photo in view", async ({
      page,
    }) => {
      test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
      await page.goto("/producing/amazon-mgm-studios");
      await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
      const opener = page.getByRole("button", { name: /^Open larger:/ }).nth(2);
      const viewer = page.getByRole("dialog", { name: "Photo viewer" });
      await expect(async () => {
        await opener.click();
        await expect(viewer).toBeVisible({ timeout: 1000 });
      }).toPass({ timeout: 20000 });
      await expect(viewer.getByRole("button", { name: "Next photo" })).toBeFocused();
      expect(await viewer.evaluate((d) => d.scrollTop)).toBe(0);
      for (const name of ["Close", "Previous photo", "Next photo"]) {
        const box = (await viewer.getByRole("button", { name }).boundingBox())!;
        expect(box.y, name).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height, name).toBeLessThanOrEqual(h);
      }
      const img = viewer.locator("figure img");
      await expect
        .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
        .toBe(true);
      const photo = (await img.boundingBox())!;
      expect(photo.y).toBeGreaterThanOrEqual(-1);
      expect(photo.y + photo.height).toBeLessThanOrEqual(h + 1);
      // Its photos have no caption, so nothing lies below the photo:
      // there is no empty dark to scroll the ✕ away into (round 4: 60px).
      expect(await viewer.evaluate((d) => d.scrollHeight - d.clientHeight)).toBeLessThanOrEqual(1);
      // A tap on the band over the photo's top is a tap on the photo: it
      // closed the viewer in round 4.
      expect(photo.y, "the photo reaches under the band").toBeLessThanOrEqual(30);
      await page.touchscreen.tap(photo.x + photo.width / 2, 30);
      await expect(viewer).toBeVisible();
    });
  });
}

// No photo on the site has a caption yet, so one is written into
// /producing/amazon-mgm-studios's page data (its carousel captions are set,
// its photo-grid captions are all empty). With a caption a short screen's
// dialog scrolls: round 5 found the <dialog> itself became a Tab stop with an invisible ring, and Tab parked
// Previous and Next under the pinned band, Next's ring reading as the ✕'s.
// Chromium animates keyboard scrolling, so every reading waits for the scroll
// to settle (round 6: without that, this case failed 3 runs in 10 unmutated).
test.describe("on a short screen with a caption, 320×200", () => {
  test.use({ viewport: { width: 320, height: 200 }, bypassCSP: true });
  const caption = "The crowd at the reveal, an hour before the doors opened, every phone up.";

  async function openWithCaption(page: Page) {
    await page.route("**/producing/amazon-mgm-studios", async (route) => {
      const res = await route.fetch();
      const body = (await res.text()).replaceAll(
        "caption:null",
        `caption:${JSON.stringify(caption)}`,
      );
      await route.fulfill({ response: res, body });
    });
    await page.goto("/producing/amazon-mgm-studios");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    const opener = page.getByRole("button", { name: /^Open larger:/ }).first();
    const viewer = page.getByRole("dialog", { name: "Photo viewer" });
    await expect(async () => {
      await opener.click();
      await expect(viewer).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 20000 });
    await expect(viewer.getByText(caption)).toBeAttached();
    await expect(viewer.getByRole("button", { name: "Next photo" })).toBeFocused();
    return viewer;
  }

  // Resolves once the dialog's scrollTop has held still for 200ms.
  const settle = (viewer: Locator) =>
    viewer.evaluate(
      (d) =>
        new Promise<void>((done) => {
          let last = -1;
          let still = 0;
          const tick = () => {
            if (d.scrollTop === last) still += 1;
            else {
              last = d.scrollTop;
              still = 0;
            }
            if (still >= 4) done();
            else setTimeout(tick, 50);
          };
          tick();
        }),
    );

  // The band lets the pointer through, so elementFromPoint cannot see it
  // over an arrow: compare the arrow's top with the band's foot instead.
  const focused = (page: Page) =>
    page.evaluate(() => {
      const a = document.activeElement as HTMLElement;
      const band = document.querySelector("dialog[open] .viewer-bar")!.getBoundingClientRect();
      return {
        tag: a.tagName,
        name: a.getAttribute("aria-label") ?? a.tagName,
        top: a.getBoundingClientRect().top,
        bandFoot: band.bottom,
      };
    });

  test("/producing/amazon-mgm-studios: Tab never stops on the dialog, and a focused arrow is never under the band", async ({
    page,
  }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    const viewer = await openWithCaption(page);
    for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowDown");
    await settle(viewer);
    expect(await viewer.evaluate((d) => d.scrollTop)).toBeGreaterThan(0);
    const seen = new Set<string>();
    for (const key of ["Shift+Tab", "Tab", "Tab", "Tab", "Tab"]) {
      await page.keyboard.press(key);
      await settle(viewer);
      const f = await focused(page);
      expect(f.tag, key).not.toBe("DIALOG");
      // Past the last control Chromium hands focus to its own UI (BODY).
      if (f.name === "BODY") continue;
      seen.add(f.name);
      if (f.name !== "Close")
        expect(f.top, `${key}: ${f.name} is under the band`).toBeGreaterThanOrEqual(f.bandFoot - 1);
    }
    expect([...seen].sort()).toEqual(["Close", "Next photo", "Previous photo"]);
  });

  // Rounds 6 to 8 tried revealing a focused arrow when a keyboard scroll
  // settled; each version pulled back a later scroll from no key or press (a
  // screen reader's cursor, find in page), and the mechanism was removed. This
  // case guards against any such snap-back coming back.
  test("/producing/amazon-mgm-studios: a later scroll to the caption, from no key or press, stays put", async ({
    page,
  }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    const viewer = await openWithCaption(page);
    await page.waitForTimeout(1500);
    await viewer.evaluate((d) =>
      d.querySelector("figcaption")!.scrollIntoView({ block: "nearest" }),
    );
    await settle(viewer);
    const box = (await viewer.locator("figcaption").boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(200 + 1);
  });
});
