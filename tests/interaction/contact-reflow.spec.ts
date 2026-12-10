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

test("/contact: the send button's focus ring shows on the page ground", async ({ page }) => {
  await open(page, 16);
  const button = page.getByRole("button", { name: "Send message" });
  // The ring only matters where the button can take focus (keys set).
  test.skip(await button.isDisabled(), "the form is not configured here; the button cannot focus");
  await page.getByLabel("Message").focus();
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
      // The ground must be an opaque colour: a transparent one parses as
      // black, so a white ring would score 21 against nothing at all.
      // The form sits on the page's own ground since 2026-12-10, so that is
      // the body's background.
      const bg = getComputedStyle(document.body).backgroundColor;
      // Only opaque rgb() counts: rgba(), or any other form Chrome may give
      // (color(), oklab() with a "/ alpha"), refuses rather than guesses.
      if (!/^rgb\(/.test(bg)) return -1;
      const ring = lum(getComputedStyle(b).outlineColor);
      const ground = lum(bg);
      const [hi, lo] = [ring, ground].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    });
  await expect.poll(ratio, { timeout: 5000 }).toBeGreaterThanOrEqual(3);
});

// A failed send draws the refusal just above the button (review round 3). With
// the button at the screen's bottom edge, the usual place a thumb leaves it,
// that pushed the focused button off screen and cut the refusal mid-sentence
// (390×667: 50 of its 82px showing, the button at 714–756). The page scrolls
// the button back into view. No POST leaves the browser: every non-GET is
// answered here with SvelteKit's failure payload.
for (const { width, height, standard } of [
  { width: 390, height: 667, standard: 16 },
  { width: 320, height: 568, standard: 24 },
  { width: 1280, height: 800, standard: 16 },
]) {
  test(`/contact at ${width}×${height} with a ${standard}px default: a failed send leaves the refusal and the button on screen`, async ({
    browser,
  }) => {
    const ctx = await browser.newContext({
      viewport: { width, height },
      serviceWorkers: "block",
    });
    await ctx.route("**/*", (route) =>
      route.request().method() === "GET"
        ? route.continue()
        : route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
              type: "failure",
              status: 400,
              data: JSON.stringify([
                { error: 1 },
                "Something went wrong sending that. Please try again, or email instead.",
              ]),
            }),
          }),
    );
    try {
      const page = await ctx.newPage();
      await open(page, standard);
      const button = page.getByRole("button", { name: "Send message" });
      test.skip(await button.isDisabled(), "the form is not configured here; it cannot send");
      await page.getByLabel("Name").fill("Test");
      await page.getByLabel("Email").fill("test@example.com");
      await page.getByLabel("Message").fill("Hello");
      // The button's bottom on the screen's bottom edge. Instant: the site
      // scrolls smoothly otherwise.
      await button.evaluate((b) => {
        const r = b.getBoundingClientRect();
        window.scrollTo({
          top: window.scrollY + r.bottom - window.innerHeight,
          behavior: "instant",
        });
      });
      await button.focus();
      await page.keyboard.press("Enter");
      const alert = page.getByRole("alert");
      await expect(alert).toContainText("Something went wrong");
      await expect(button).toBeFocused();
      // The fixed nav covers the top of the screen (70 to 102px here); nothing
      // may sit under it. /contact has no <header>: the bar is the layout's
      // fixed <nav>, and it must be found, or the check below is against 0.
      const bar = await page.evaluate(() => {
        const nav = [...document.querySelectorAll("nav")].find(
          (n) => getComputedStyle(n).position === "fixed",
        );
        return nav?.getBoundingClientRect().bottom ?? 0;
      });
      expect(bar).toBeGreaterThan(0);
      const box = () =>
        page.evaluate(() => {
          const a = document.querySelector('[role="alert"]')!.getBoundingClientRect();
          const b = document.querySelector('main button[type="submit"]')!.getBoundingClientRect();
          return { at: a.top, ab: a.bottom, bt: b.top, bb: b.bottom, h: window.innerHeight };
        });
      await expect
        .poll(
          async () => {
            const r = await box();
            return r.at >= bar - 0.5 && r.bb <= r.h + 0.5 && r.bt >= bar - 0.5;
          },
          { timeout: 5000 },
        )
        .toBe(true);
    } finally {
      await ctx.close();
    }
  });
}
