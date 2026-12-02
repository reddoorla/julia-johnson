import { expect, test, type Page } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "../smoke/routes";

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

const px = (v: string) => Number.parseFloat(v);

for (const [width, display] of [
  [390, 44],
  [1280, 64],
] as const) {
  test(`/about at ${width}: the headlines are on the sheet's display steps, ${display}px`, async ({
    page,
  }) => {
    await openAbout(page, width);
    const size = await page
      .getByText("Visionary & Doer.", { exact: true })
      .evaluate((el) => getComputedStyle(el).fontSize);
    expect(px(size)).toBe(display);
  });
}

test("/about: the section labels are tracked capitals in the text family, not the serif", async ({
  page,
}) => {
  await openAbout(page, 1280);
  const style = await page
    .getByRole("button", { name: "Experience" })
    .locator("span")
    .first()
    .evaluate((el) => {
      const s = getComputedStyle(el);
      return { family: s.fontFamily, size: s.fontSize, tracking: s.letterSpacing };
    });
  expect(style.family).toMatch(/^"?Instrument Sans/);
  expect(px(style.size)).toBe(13);
  expect(px(style.tracking)).toBeGreaterThan(0);
});

// Each title holds one line at every width at the 16px default (rounds 1
// and 2): a fixed 64px broke them in the 321px to 441px column of the
// two-column layout, and a fixed 44px in the 305px column of a 360px phone. Since
// #29 the layout is one column until 1024, so 766 and 768 now measure a wide
// single column; 1024 is the two-column edge. Measured in her font, once it has loaded: before
// that the fallback serif is wider, and a title can wrap for the moment of
// the swap.
const titles = ["Creative Producer.", "Experiential Producer.", "Visionary & Doer."];
const oneLine = async (page: Page) => {
  await page.evaluate(() => document.fonts.ready);
  for (const line of titles) {
    await expect
      .poll(
        () =>
          page.getByText(line, { exact: true }).evaluate((el) => {
            const s = getComputedStyle(el);
            return el.getBoundingClientRect().height / parseFloat(s.lineHeight);
          }),
        { message: line },
      )
      .toBeLessThan(1.5);
  }
};
for (const width of [320, 360, 390, 766, 768, 1024, 1280]) {
  test(`/about at ${width}: each headline is one line`, async ({ page }) => {
    await openAbout(page, width);
    await oneLine(page);
  });
}

// The UX pass (d): About is one column until lg, so from 560 to 1023 the
// titles keep the full 64px step. In the old two-column layout the right-hand
// column was 321 to 448px there, and the titles dipped to 43px at 768.
for (const width of [560, 640, 768, 900, 1023]) {
  test(`/about at ${width}: the headlines hold the 64px display step`, async ({ page }) => {
    await openAbout(page, width);
    await page.evaluate(() => document.fonts.ready);
    const size = await page
      .getByText("Experiential Producer.", { exact: true })
      .evaluate((el) => getComputedStyle(el).fontSize);
    expect(px(size)).toBe(64);
  });
}

// A reader's larger default font size (round 3). A root style would move rem
// but not the rem media queries, which read the browser's default, so the
// default itself is set, through Chromium's DevTools protocol.
const withDefaultFontSize = async (page: Page, browserName: string, size: number) => {
  test.skip(browserName !== "chromium", "sets the default font size through CDP");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Page.setFontSizes", { fontSizes: { standard: size } });
};
// At 20px the floor (35px) sets the size at 320, with the least to spare of
// any width; 1024 is the two-column layout.
for (const width of [320, 1024]) {
  test(`/about at ${width} with a 20px default font size: each headline is one line`, async ({
    page,
    browserName,
  }) => {
    await withDefaultFontSize(page, browserName, 20);
    await openAbout(page, width);
    await oneLine(page);
  });
}
// At 24px (Chrome's "Very large") the 1.75rem floor is 42px, wider than
// 13.4% of a phone's column, so a title may wrap: on purpose, the reader's
// size wins. What must hold is that every line still fits its column: the
// Range check is the guard. The page-width check is only a backstop for
// gross overflow, since body clips sideways and the scrollbar gutter gives
// it 15px of slack.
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
// never bound: a "0" in Instrument Sans is 11px at 17px, so 68ch is 748px.)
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
    const rows = [...el.querySelectorAll("p")].map((p) => {
      const range = document.createRange();
      range.selectNodeContents(p);
      return [...new Set([...range.getClientRects()].map((r) => Math.round(r.top)))];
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
