import { expect, test, type Page } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT } from "../smoke/routes";

// /contact at a large browser default font (PR #39, review round 1). A
// <fieldset> keeps min-inline-size: min-content, so at 20 or 24px its inputs
// pushed it up to 157px past the white panel; her email address, one long
// word, ran off the panel too. Geometry under a reader's font setting, so
// scaffold tier. The font size is the browser's default (CDP), not a root
// style: rem media queries read the default.

async function open(page: Page, standard: number) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Page.setFontSizes", { fontSizes: { standard, fixed: standard } });
  await page.goto("/contact");
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
  await page.evaluate(() => document.fonts.ready);
}

for (const width of [320, 390]) {
  for (const standard of [20, 24]) {
    test(`/contact at ${width} with a ${standard}px default: nothing runs past its column`, async ({
      browser,
    }) => {
      const ctx = await browser.newContext({ viewport: { width, height: 800 } });
      const page = await ctx.newPage();
      await open(page, standard);
      const spill = await page.evaluate(() => {
        const panel = document.querySelector("main form")!.parentElement!;
        const cs = getComputedStyle(panel);
        const r = panel.getBoundingClientRect();
        const panelRight = r.right - Number.parseFloat(cs.paddingRight);
        const over = (el: Element, right: number) =>
          Math.max(0, ...[...el.getClientRects()].map((b) => b.right - right));
        const controls = [...document.querySelectorAll("main form input, main form textarea")]
          .filter((el) => el.getClientRects().length)
          .map((el) => over(el, panelRight));
        const mailto = [...document.querySelectorAll('main a[href^="mailto:"]')].map((a) => {
          const p = a.parentElement!;
          const pr =
            p.getBoundingClientRect().right - Number.parseFloat(getComputedStyle(p).paddingRight);
          return over(a, pr);
        });
        return { controls, mailto };
      });
      // Positive evidence: the fields and at least one email link were measured.
      expect(spill.controls.length).toBeGreaterThan(2);
      expect(spill.mailto.length).toBeGreaterThan(0);
      expect(Math.max(...spill.controls)).toBeLessThanOrEqual(0.5);
      expect(Math.max(...spill.mailto)).toBeLessThanOrEqual(0.5);
      await ctx.close();
    });
  }
}

test("/contact: the send button's focus ring shows on the white panel", async ({ page }) => {
  await open(page, 16);
  const button = page.getByRole("button", { name: "Send message" });
  // The ring only matters where the button can take focus (keys set).
  test.skip(await button.isDisabled(), "the form is not configured here; the button cannot focus");
  await page.getByTestId("privacy-notice").getByRole("link").focus();
  await page.keyboard.press("Tab");
  await expect(button).toBeFocused();
  // Polled: under a cold `vite dev` the utilities' stylesheet can arrive
  // after hydration, and the first read then sees the base ring (white).
  const ratio = () =>
    button.evaluate((b) => {
      const lum = (c: string) => {
        const [r, g, bl] = c
          .match(/[\d.]+/g)!
          .slice(0, 3)
          .map(Number)
          .map((v) => {
            const x = v / 255;
            return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
          });
        return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
      };
      const ring = lum(getComputedStyle(b).outlineColor);
      const ground = lum(getComputedStyle(b.closest("form")!.parentElement!).backgroundColor);
      const [hi, lo] = [ring, ground].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    });
  await expect.poll(ratio, { timeout: 5000 }).toBeGreaterThanOrEqual(3);
});
