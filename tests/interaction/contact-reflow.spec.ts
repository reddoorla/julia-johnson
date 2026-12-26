import { expect, test, type Page } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT } from "../smoke/routes";
import { ratio, rgbaIn } from "./contrast";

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
  // The form sits on the page's own ground since 2026-12-10, so that is the
  // body's background. It must be opaque: `ratio` refuses a translucent one
  // rather than score a white ring 21:1 against nothing at all.
  const measure = async () => {
    const css = await button.evaluate((b) => [
      getComputedStyle(b).outlineColor,
      getComputedStyle(document.body).backgroundColor,
    ]);
    const [ring, ground] = await rgbaIn(button, css);
    return ratio(ring, ground);
  };
  await expect.poll(measure, { timeout: 5000 }).toBeGreaterThanOrEqual(3);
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
      // Any moment the button loses focus from here on, recorded as it
      // happens: a check made once can land before a late blur.
      await button.evaluate((b) =>
        b.addEventListener("focusout", () => b.setAttribute("data-test-lost-focus", "")),
      );
      await page.keyboard.press("Enter");
      const alert = page.getByRole("alert");
      await expect(alert).toContainText("Something went wrong");
      // The sticky nav covers the top of the screen; nothing may sit under it.
      // /contact has no <header>: the bar is the layout's sticky <nav>, and it
      // must be found, or the check is against 0. Read on every poll, not
      // once, so a nav that moves (hide on scroll) is measured where it is.
      const box = () =>
        page.evaluate(() => {
          const nav = [...document.querySelectorAll("nav")].find(
            (n) => getComputedStyle(n).position === "sticky",
          );
          const a = document.querySelector('[role="alert"]')!.getBoundingClientRect();
          const b = document.querySelector('main button[type="submit"]')!.getBoundingClientRect();
          return {
            bar: nav?.getBoundingClientRect().bottom ?? 0,
            at: a.top,
            ab: a.bottom,
            bt: b.top,
            bb: b.bottom,
            h: window.innerHeight,
          };
        });
      expect((await box()).bar).toBeGreaterThan(0);
      await expect
        .poll(
          async () => {
            const r = await box();
            return r.at >= r.bar - 0.5 && r.bb <= r.h + 0.5 && r.bt >= r.bar - 0.5;
          },
          { timeout: 5000 },
        )
        .toBe(true);
      // Settled (the page holds still for two frames), the button still has
      // focus and never lost it on the way.
      await expect
        .poll(() =>
          page.evaluate(async () => {
            const before = window.scrollY;
            for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
            return window.scrollY === before;
          }),
        )
        .toBe(true);
      await expect(button).toBeFocused();
      await expect(button).not.toHaveAttribute("data-test-lost-focus");
      // In view is not seen: what is drawn at the refusal's first and last
      // lines and the button's centre is the refusal and the button, not a
      // bar fixed over them (a cookie banner, a toolbar).
      const hits = await page.evaluate(() => {
        const alert = document.querySelector('[role="alert"]')!;
        const submit = document.querySelector('main button[type="submit"]')!;
        const a = alert.getBoundingClientRect();
        const b = submit.getBoundingClientRect();
        const ax = a.left + Math.min(a.width / 2, 8);
        const on = (x: number, y: number, el: Element) =>
          el.contains(document.elementFromPoint(x, y));
        return {
          alertTop: on(ax, a.top + 2, alert),
          alertBottom: on(ax, a.bottom - 2, alert),
          button: on(b.left + b.width / 2, b.top + b.height / 2, submit),
        };
      });
      expect(hits).toEqual({ alertTop: true, alertBottom: true, button: true });
    } finally {
      await ctx.close();
    }
  });
}
