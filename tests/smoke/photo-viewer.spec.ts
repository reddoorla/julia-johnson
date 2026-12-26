import { expect, test, type Locator, type Page } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "./routes";

// What a keyboard visitor to the photo viewer (PhotoViewer.svelte) would call
// a bug: losing their place when it closes, and a focused control they cannot
// see. Geometry (the band, the gutter, the caption's shape) lives in
// tests/interaction/photo-viewer-fit.spec.ts.

const PATH = "/producing/amazon-mgm-studios";

async function openViewer(page: Page, nth = 0): Promise<Locator> {
  await page.goto(PATH);
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
  const viewer = page.getByRole("dialog", { name: "Photo viewer" });
  await expect(async () => {
    await page
      .getByRole("button", { name: /^Open larger:/ })
      .nth(nth)
      .click();
    await expect(viewer).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 20_000 });
  await expect(viewer.getByRole("button", { name: "Next photo" })).toBeFocused();
  return viewer;
}

/** Nothing the visitor can see lies over the control's middle: the topmost
 *  element there is the control or something inside it. This guards WCAG 2.4.11
 *  (focus not obscured): a yes/no on whether anything covers the focused
 *  control. It pins no size or position, so it belongs in the gate. */
const onTop = (control: Locator) =>
  control.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!top && el.contains(top);
  });

test.describe("the photo viewer, by keyboard", () => {
  test.skip(isPlaceholderRepo, "needs the Prismic repository wired");

  // reddoorla/julia-johnson#11 (4): the native <dialog> gave focus back to
  // the tile that opened it, so a visitor who paged on lost their place.
  test(
    "closing it puts focus on the tile of the photo on show",
    { tag: "@smoke" },
    async ({ page }) => {
      const viewer = await openViewer(page, 0);
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("ArrowRight");
      await expect(viewer.getByText(/^3 \/ \d+$/)).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(viewer).toBeHidden();
      const third = page.getByRole("button", { name: /^Open larger:/ }).nth(2);
      await expect(third).toBeFocused();
      await expect(third).toBeInViewport();
    },
  );

  // reddoorla/julia-johnson#14: on a short screen a caption makes the dialog
  // scroll, and a scroll that carried the arrows away had to be undone by
  // the focus scroll, which a running keyboard scroll could override in
  // Chromium. The arrows now stay on screen while the caption scrolls, so a
  // focused arrow never needs scrolling back into view.
  test.describe("on a short screen with a caption", () => {
    test.use({ viewport: { width: 320, height: 200 }, bypassCSP: true });
    const caption = "The crowd at the reveal, an hour before the doors opened, every phone up.";
    /** No photo has a caption yet, so one is written into the page's data. */
    const withCaption = (page: Page) =>
      page.route(`**${PATH}`, async (route) => {
        const res = await route.fetch();
        const body = (await res.text()).replaceAll(
          "caption:null",
          `caption:${JSON.stringify(caption)}`,
        );
        await route.fulfill({ response: res, body });
      });

    test(
      "reading the caption keeps Previous and Next on screen, and Shift+Tab lands on a control in full view",
      { tag: "@smoke" },
      async ({ page }) => {
        await withCaption(page);
        const viewer = await openViewer(page, 0);
        // By keyboard from Next, where the viewer opens: the controls are
        // fixed to the screen, and a scroll key on one must still scroll
        // the dialog to the caption.
        const text = viewer.getByText(caption);
        // Settled at the top before the key: only the caption's first line shows.
        await expect.poll(() => viewer.evaluate((d) => d.scrollTop)).toBe(0);
        await page.keyboard.press("End");
        // End from a fixed control scrolls the dialog to its end, where the
        // caption is (the controls are fixed, so the key must be passed on).
        await expect
          .poll(() => viewer.evaluate((d) => d.scrollHeight - d.clientHeight - d.scrollTop))
          .toBeLessThanOrEqual(1);
        // A sanity check only (the first line shows before End too): the
        // poll above is the assertion.
        await expect(text).toBeInViewport();
        for (const name of ["Previous photo", "Next photo"])
          await expect(viewer.getByRole("button", { name }), name).toBeInViewport({ ratio: 1 });
        // The scroll that raced the focus in Chromium: a key scroll, then a
        // Shift+Tab with no pause between.
        await page.keyboard.press("ArrowUp");
        await page.keyboard.press("Shift+Tab");
        const previous = viewer.getByRole("button", { name: "Previous photo" });
        await expect(previous).toBeFocused();
        await expect(previous).toBeInViewport({ ratio: 1 });
        await expect.poll(() => onTop(previous)).toBe(true);
        await page.keyboard.press("Shift+Tab");
        const close = viewer.getByRole("button", { name: "Close" });
        await expect(close).toBeFocused();
        await expect(close).toBeInViewport({ ratio: 1 });
        await expect.poll(() => onTop(close)).toBe(true);
      },
    );

    // reddoorla/julia-johnson#131: the next photo was above the screen.
    test(
      "paging on from the caption's end shows the next photo",
      { tag: "@smoke" },
      async ({ page }) => {
        await withCaption(page);
        const viewer = await openViewer(page, 0);
        await page.keyboard.press("End");
        await expect.poll(() => viewer.evaluate((d) => d.scrollTop)).toBeGreaterThan(0);
        await page.keyboard.press("ArrowRight");
        await expect(viewer.getByText(/^2 \/ \d+$/)).toBeVisible();
        // Read on the scroll, and on the photo only once it has its size: until
        // it loads it is 0px tall and counts as on screen wherever it is.
        await expect.poll(() => viewer.evaluate((d) => d.scrollTop)).toBe(0);
        const photo = viewer.locator("figure img");
        await expect
          .poll(() => photo.evaluate((img) => img.getBoundingClientRect().height))
          .toBeGreaterThan(0);
        await expect(photo).toBeInViewport({ ratio: 0.9 });
      },
    );
  });
});
