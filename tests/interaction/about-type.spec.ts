import { expect, test, type Page } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "../smoke/routes";
import { withDefaultFontSize } from "./font-size";

// The About page set in the brand sheet's type scale (tokens.json, approved
// 2026-12-01). Computed sizes and families are design values, so this is
// scaffold tier: a human's change to the scale wins over these numbers.

const openAbout = async (page: Page, width: number) => {
  test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/about");
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
  for (const button of await page.locator("main button[aria-expanded]").all()) {
    await button.click();
    await expect(button).toHaveAttribute("aria-expanded", "true");
  }
};

// Her type spec (2026-12-03) replaced the brand sheet's display steps and
// Instrument Serif: the headline sizes, the label family and the one-line
// rule that were pinned here moved to type-system.spec.ts, which measures her
// spec (titles may wrap between words, never mid-word).
const titles = ["Creative Producer.", "Experiential Producer.", "Visionary & Doer."];
// A reader's larger default font size (round 3): ./font-size.ts.
// At 24px (Chrome's "Very large") the display step is 72px and the column
// cap, 14% of the column, sets the size instead. What must hold is that every
// line still fits its column: the Range check is the guard. The page-width
// check is only a backstop for gross overflow, since body clips sideways and
// the scrollbar gutter gives it 15px of slack.
test("/about at 320 with a 24px default font size: every headline line fits its column", async ({
  page,
  browserName,
}) => {
  await withDefaultFontSize(page, browserName, 24);
  await openAbout(page, 320);
  await page.evaluate(() => document.fonts.ready);
  for (const line of titles) {
    await expect
      .poll(
        () =>
          page.getByText(line, { exact: true }).evaluate((el) => {
            const range = document.createRange();
            range.selectNodeContents(el);
            const right = Math.max(...[...range.getClientRects()].map((r) => r.right));
            return right - el.getBoundingClientRect().right;
          }),
        { message: line },
      )
      .toBeLessThanOrEqual(0.5);
  }
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

// A line that wraps must not read as a new item (round 1): her lines carry no
// bullets, so the space between two items has to be larger than the step
// from a wrapped line to its second line. The check writes a long entry into
// Things I love and compares the two steps.
test("/about at 390: a wrapped line sits closer than the next item", async ({ page }) => {
  await openAbout(page, 390);
  const { wrapStep, itemStep } = await page
    .getByRole("region", { name: "Things I love" })
    .evaluate((el) => {
      const first = el.querySelector("li")!;
      first.textContent = "Sleeping under the stars on the long drive home from Joshua Tree";
      const range = document.createRange();
      range.selectNodeContents(first);
      const tops = [...new Set([...range.getClientRects()].map((r) => Math.round(r.top)))];
      const next = first.nextElementSibling!;
      const nextRange = document.createRange();
      nextRange.selectNodeContents(next);
      return {
        wrapStep: tops[1] - tops[0],
        itemStep: Math.round(nextRange.getClientRects()[0].top) - tops[tops.length - 1],
      };
    });
  expect(wrapStep).toBeGreaterThan(0);
  expect(itemStep - wrapStep).toBeGreaterThanOrEqual(6);
});

test("/about at 1280: Things I love runs in two columns", async ({ page }) => {
  await openAbout(page, 1280);
  const lefts = await page
    .getByRole("region", { name: "Things I love" })
    .locator("li")
    .evaluateAll(
      (els) => new Set(els.map((el) => Math.round(el.getBoundingClientRect().left))).size,
    );
  expect(lefts).toBe(2);
});

// R22: running text stops near 68 characters a line (the brand sheet's body
// step). Her panels hold short lines today, so the check sets her own
// Experience lines on one unwrapped line inside the panel for an average
// character width in its font, and divides the panel's width by it. At 760
// the page is still one column and the panel's track is ~705px, 82 of her
// characters, so the cap is what holds the measure. (A first cap of 68ch
// never bound: a "0" in Instrument Sans, the face then, was 11px at 17px.)
test("/about at 760: a panel keeps a measure near 68 characters", async ({ page }) => {
  await openAbout(page, 760);
  const perLine = await page.getByRole("region", { name: "Experience" }).evaluate((el) => {
    const probe = document.createElement("span");
    probe.style.whiteSpace = "nowrap";
    probe.textContent = [...el.querySelectorAll("p")].map((p) => p.textContent).join(" ");
    el.append(probe);
    const charWidth = probe.getBoundingClientRect().width / probe.textContent.length;
    probe.remove();
    return el.getBoundingClientRect().width / charWidth;
  });
  expect(perLine).toBeLessThanOrEqual(70);
});

// reddoorla/julia-johnson#22: when a title wraps (a 24px default on a 320px
// phone), the step from its last line to the next title must be larger than
// the step between its own lines, so a wrapped line does not read as a new
// title.
test("/about at 320 with a 24px default: titles sit further apart than a wrapped title's lines", async ({
  page,
  browserName,
}) => {
  await withDefaultFontSize(page, browserName, 24);
  await openAbout(page, 320);
  await page.evaluate(() => document.fonts.ready);
  const m = await page.locator(".headlines").evaluate((el) => {
    // Each line's top, from the title's text alone. A Range over the whole
    // <p> also returns the staggered spans' block boxes, whose tops sit 5px
    // above their text's, so every line read as two and the step came out
    // -5 (the 12-10 stagger made every title two block lines).
    const rows = [...el.querySelectorAll("p")].map((p) => {
      const tops: number[] = [];
      const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const r of range.getClientRects()) if (r.width > 0) tops.push(Math.round(r.top));
      }
      return [...new Set(tops)].sort((a, b) => a - b);
    });
    const wrapped = rows.findIndex((r, i) => r.length > 1 && i < rows.length - 1);
    if (wrapped < 0) return { rows, wrapStep: 0, titleStep: 0 };
    const r = rows[wrapped];
    return { rows, wrapStep: r[1] - r[0], titleStep: rows[wrapped + 1][0] - r[r.length - 1] };
  });
  // Positive evidence that a title wrapped, so this cannot pass on one-line
  // titles.
  expect(m.wrapStep, JSON.stringify(m)).toBeGreaterThan(0);
  expect(m.titleStep - m.wrapStep, JSON.stringify(m)).toBeGreaterThanOrEqual(3);
});

// The bar over the page's first title, for a reader with larger text. At 320
// with a 24px default the wordmark took two lines and the fixed bar covered
// 2px of About's title (#127's review); with WCAG 1.4.12's text spacing it
// covered 22 to 25px (#140). And the cap that then kept the name on one line
// made it smaller as the default grew, 16.9px at 32px (#139).
const SPACING =
  "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }";
for (const [width, size, spaced] of [
  [320, 16, false],
  [320, 24, false],
  [320, 32, false],
  [390, 32, false],
  [320, 16, true],
  [390, 24, true],
  [320, 32, true],
] as const)
  test(`/about at ${width} with a ${size}px default${spaced ? " and 1.4.12's text spacing" : ""}: the name is whole and no smaller, and the nav clears the content`, async ({
    page,
    browserName,
  }) => {
    await withDefaultFontSize(page, browserName, size);
    await openAbout(page, width);
    if (spaced) await page.addStyleTag({ content: SPACING });
    await page.evaluate(() => document.fonts.ready);
    const m = await page.evaluate(() => {
      // openAbout opens the page's disclosures, which can scroll it.
      window.scrollTo({ top: 0, behavior: "instant" });
      const nav = document.querySelector("nav")!;
      const mark = nav.querySelector("[data-wordmark]")!;
      const range = document.createRange();
      range.selectNodeContents(mark);
      const main = document.querySelector("main")!;
      return {
        size: parseFloat(getComputedStyle(mark).fontSize),
        nameRight: Math.max(...[...range.getClientRects()].map((r) => r.right)),
        nameBottom: range.getBoundingClientRect().bottom,
        buttonLeft: nav.querySelector("button[aria-label='Open menu']")!.getBoundingClientRect()
          .left,
        navBottom: nav.getBoundingClientRect().bottom,
        contentTop:
          main.getBoundingClientRect().top + parseFloat(getComputedStyle(main).paddingTop),
      };
    });
    const seen = JSON.stringify(m);
    // Her size at 320 with a 16px default.
    expect(m.size, seen).toBeGreaterThanOrEqual(24);
    expect(m.nameRight, seen).toBeLessThanOrEqual(m.buttonLeft + 0.5);
    expect(m.nameBottom, seen).toBeLessThanOrEqual(m.navBottom);
    expect(m.navBottom, seen).toBeLessThanOrEqual(m.contentTop);
  });

// The other half: a control scrolled into view stops clear of the taller bar,
// with the 4px its focus ring takes (a 2px ring, 2px off it).
for (const [width, size] of [
  [320, 16],
  [390, 24],
] as const)
  test(`/producing at ${width} with a ${size}px default and 1.4.12's text spacing: a focused link and its ring clear the nav`, async ({
    page,
    browserName,
  }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    await withDefaultFontSize(page, browserName, size);
    await page.setViewportSize({ width, height: 700 });
    await page.goto("/producing");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    await page.addStyleTag({ content: SPACING + "html { scroll-behavior: auto !important; }" });
    await page.evaluate(() => document.fonts.ready);
    const links = page.locator("main a");
    const count = await links.count();
    await links.last().focus();
    let atEdge = 0;
    for (let i = 1; i < count; i++) {
      await page.keyboard.press("Shift+Tab");
      const { top, bar } = await page.evaluate(() => ({
        top: document.activeElement!.getBoundingClientRect().top,
        bar: document.querySelector("nav")!.getBoundingClientRect().bottom,
      }));
      expect(top - bar, `link ${count - i}`).toBeGreaterThanOrEqual(4);
      if (top - bar < 30) atEdge++;
    }
    // Control: some link was scrolled to the bar's edge, where the padding decides.
    expect(atEdge).toBeGreaterThan(0);
  });

// A focus in the bar must not move the page: a bar inside the root's scroll
// padding (a sticky one was tried for #140) scrolled it up a screenful when
// the menu closed and its trigger took focus back.
for (const [width, height] of [
  [390, 700],
  [1280, 800],
] as const)
  test(`/producing at ${width}, scrolled: focus moving through the bar leaves the page where it is`, async ({
    page,
  }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    await page.setViewportSize({ width, height });
    await page.goto("/producing");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    await page.evaluate(() => window.scrollTo({ top: 1200, behavior: "instant" }));
    const at = () => page.evaluate(() => Math.round(window.scrollY));
    expect(await at()).toBe(1200);
    const bar = page.locator("nav").first();
    if (width < 1024) {
      await bar.getByRole("button", { name: "Open menu" }).click();
      await page.keyboard.press("Escape");
      await expect(bar.getByRole("button", { name: "Open menu" })).toBeFocused();
    } else await bar.getByRole("link", { name: "Contact" }).focus();
    await page.keyboard.press("Shift+Tab");
    await expect(bar.locator(":focus")).toHaveCount(1);
    // Two frames: a focus scroll lands with the next one.
    await page.evaluate(async () => {
      for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
    });
    expect(await at()).toBe(1200);
  });

// reddoorla/julia-johnson#34: below lg the page is one column, and her photo
// is capped (36rem) so that a 1023×700 tablet shows her first title on the
// first screen. Since the 12-10 stagger every title is two lines, and the
// second line of the first ends at 712.6px of 700 (measured 2026-12-14), so
// what the cap still holds is the first line; without the cap the first line
// starts at about 870px. Geometry, so scaffold tier.
test("/about at 1023×700: the first title's first line is on the first screen", async ({
  page,
}) => {
  test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
  await page.setViewportSize({ width: 1023, height: 700 });
  await page.goto("/about");
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
  // The photo's own size sets where the titles start, so wait for it.
  await expect
    .poll(() =>
      page
        .locator("main img")
        .first()
        .evaluate((img: HTMLImageElement) => img.complete),
    )
    .toBe(true);
  await page.evaluate(() => document.fonts.ready);
  const m = await page.evaluate(() => ({
    scrollY,
    bottom: document.querySelector(".headlines p > span")!.getBoundingClientRect().bottom,
    height: innerHeight,
  }));
  expect(m.scrollY).toBe(0);
  expect(m.bottom, JSON.stringify(m)).toBeLessThanOrEqual(m.height);
});
