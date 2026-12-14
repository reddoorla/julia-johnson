import { expect, test, type Page } from "@playwright/test";
import {
  HYDRATED,
  HYDRATION_TIMEOUT,
  asReturningVisitor,
  isPlaceholderRepo,
} from "../smoke/routes";

// The UX pass (d, 3 of 3): the Producing grid opens on a full-width lead card,
// her "Name - Role" titles set as a name over a kicker (her type spec, #78),
// every name in her display face (her 12-03 length rule retired, Julia
// 2026-12-08: "consistency of headers"), and the home reel centred on a phone. Computed sizes and geometry, so scaffold tier.

async function ready(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
  await page.evaluate(() => document.fonts.ready);
}

const px = (s: string) => Number.parseFloat(s);

test("/producing at 1280: the first card leads at full width, the rest in pairs", async ({
  page,
}) => {
  test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
  await page.setViewportSize({ width: 1280, height: 800 });
  await ready(page, "/producing");
  const m = await page.evaluate(() => {
    const ul = document.querySelector("main ul:has(> li a[href^='/producing/'])")!;
    const lis = [...ul.querySelectorAll(":scope > li")];
    const name = (li: Element) => getComputedStyle(li.querySelector("h3 > span")!).fontSize;
    const face = (li: Element) => getComputedStyle(li.querySelector("h3 > span")!).fontFamily;
    const role = (li: Element) => {
      const spans = li.querySelectorAll("h3 > span");
      return spans.length > 2 ? getComputedStyle(spans[2]).fontSize : null;
    };
    return {
      ul: ul.getBoundingClientRect().width,
      widths: lis.map((li) => li.getBoundingClientRect().width),
      leadName: name(lis[0]),
      cardName: name(lis[1]),
      faces: lis.map(face),
      cardRole: role(lis[1]),
      count: lis.length,
    };
  });
  expect(m.count).toBeGreaterThan(2);
  expect(m.widths[0]).toBeCloseTo(m.ul, 0);
  for (const w of m.widths.slice(1)) expect(w).toBeLessThan(m.ul * 0.6);
  // Every name in the display face: the lead at the display step, a card at
  // the card step (both under their column caps at 1280); the role is a kicker.
  for (const f of m.faces) expect(f).toMatch(/^"?JJ Display/);
  expect(px(m.leadName)).toBeCloseTo(64, 0);
  expect(px(m.cardName)).toBeCloseTo(36, 0);
  expect(px(m.cardRole!)).toBeCloseTo(12, 0);
});

test("/producing at 390: one column, the lead's name at the display step and a card's at 28px", async ({
  page,
}) => {
  test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
  await page.setViewportSize({ width: 390, height: 844 });
  await ready(page, "/producing");
  const m = await page.evaluate(() => {
    const spans = [...document.querySelectorAll("main li h3 > span:first-child")];
    // The lead's column, as `cqi` reads it (its `li` is the @container).
    const li = spans[0].closest("li")!;
    return { sizes: spans.map((s) => getComputedStyle(s).fontSize), column: li.clientWidth };
  });
  // 48px, or 13.72% of the column where that is smaller.
  expect(px(m.sizes[0])).toBeCloseTo(Math.min(48, 0.1372 * m.column), 0);
  expect(px(m.sizes[1])).toBeCloseTo(28, 0);
});

// Her first case study's name is long, and in the display face like every
// name: the display step (48px at 390, 64px at 1280, fluid between), or
// 13.72% of its column where that is smaller.
for (const [width, size] of [
  [390, 48],
  [600, 51.8],
  [1280, 64],
] as const) {
  test(`a case study at ${width}: its name is on the ${size}px step and the way back is there`, async ({
    page,
  }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    await page.setViewportSize({ width, height: 900 });
    await ready(page, "/producing");
    const href = await page.locator("main li a[href^='/producing/']").first().getAttribute("href");
    await ready(page, href!);
    const name = page.locator("main h1 > span").first();
    const m = await name.evaluate((el) => {
      const box = el.closest("h1")!.parentElement!;
      const s = getComputedStyle(box);
      return {
        size: getComputedStyle(el).fontSize,
        column: box.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight),
      };
    });
    expect(px(m.size)).toBeCloseTo(Math.min(size, 0.1372 * m.column), 0);
    await expect(page.getByTestId("case-back")).toBeVisible();
  });
}

test("/ at 390×844: the reel sits in the middle of the space between nav and footer", async ({
  page,
}) => {
  test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
  await page.setViewportSize({ width: 390, height: 844 });
  // Home itself, not the first-visit intro over it. The intro's lightbox
  // carries a second video in <main>, so the reel is found by its slice
  // (reddoorla/julia-johnson#79: `main video` matched both and the strict
  // locator threw before the centring check ran).
  await asReturningVisitor(page);
  await ready(page, "/");
  const reel = 'main [data-slice-type="reel_video"] video';
  await expect(page.locator(reel)).toBeVisible();
  const m = await page.evaluate((reel) => {
    // The video sits centred in its frame, so its centre is the frame's.
    const frame = document.querySelector(reel)!;
    const r = frame.getBoundingClientRect();
    const main = document.querySelector("main")!;
    const top = px(getComputedStyle(main).paddingTop) + main.getBoundingClientRect().top + scrollY;
    const bottom = document.querySelector("footer")!.getBoundingClientRect().top + scrollY;
    function px(s: string) {
      return Number.parseFloat(s);
    }
    return { mid: r.top + scrollY + r.height / 2, space: (top + bottom) / 2 };
  }, reel);
  expect(Math.abs(m.mid - m.space)).toBeLessThan(8);
});

// Her words verbatim, as a screen reader gets them. Playwright's own name
// computation ignores text-transform, but Chrome's accessibility tree applies
// it: an uppercase role read "…- LIVE ACTION CAMPAIGN" (#36 round 1). So the
// name comes from CDP, and is compared with the card's textContent, which
// is her title character for character (CaseTitle.test.ts).
test("/producing: each card's accessible name in Chrome is her title as written", async ({
  page,
}) => {
  test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
  await ready(page, "/producing");
  const cards = page.locator("main li a[href^='/producing/']");
  const titles = await cards.evaluateAll((as) =>
    as.map((a) => a.querySelector("h3")!.textContent!.trim()),
  );
  expect(titles.some((t) => / - /.test(t))).toBe(true);
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = (await cdp.send("Accessibility.getFullAXTree")) as {
    nodes: { role?: { value: string }; name?: { value: string } }[];
  };
  const links = nodes.filter((n) => n.role?.value === "link").map((n) => n.name?.value ?? "");
  for (const t of titles) expect(links).toContain(t);
});

// Round 1: at 320 with a 20px or 24px browser default, two columns of
// Previous and Next ran their roles into each other ("EXPERIENTIALCOMMERCIAL").
// They stack below sm now.
test("a case study at 320 with a 24px default: Previous and Next do not overprint", async ({
  browser,
}) => {
  test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
  const ctx = await browser.newContext({ viewport: { width: 320, height: 900 } });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Page.setFontSizes", { fontSizes: { standard: 24, fixed: 24 } });
  await ready(page, "/producing/borderlands");
  // The TEXT's boxes, not the links': overflowing text spills past its link.
  const overlap = await page.evaluate(() => {
    const nav = document.querySelector('nav[aria-label="More case studies"]')!;
    const boxes = (a: Element | null) =>
      a
        ? [...a.querySelectorAll("span")]
            .filter((s) => !s.querySelector("span") && s.getClientRects().length)
            .flatMap((s) => {
              const range = document.createRange();
              range.selectNodeContents(s);
              return [...range.getClientRects()];
            })
        : [];
    const prev = boxes(nav.querySelector('a[rel="prev"]'));
    const next = boxes(nav.querySelector('a[rel="next"]'));
    let worst = 0;
    for (const a of prev)
      for (const b of next) {
        const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (x > 0 && y > 0) worst = Math.max(worst, Math.min(x, y));
      }
    return { worst, both: prev.length > 0 && next.length > 0 };
  });
  expect(overlap.both).toBe(true);
  expect(overlap.worst).toBe(0);
  await ctx.close();
});
