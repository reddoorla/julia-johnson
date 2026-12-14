import { expect, test, type Page } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo, asReturningVisitor } from "./routes";

// A display title is capped by its column for her longest word, but an editor
// can publish a longer one (reddoorla/julia-johnson#125: a 34-letter word
// scrolled /producing/ho2k 13px sideways at 1280 and 416px at 320). The word
// breaks at the column's edge instead. A content case: the title is written in
// the page, as an editor's would arrive, so the check holds with no such title
// published.

test.skip(isPlaceholderRepo, "her pages need the wired repository");

const LONG = "Supercalifragilisticexpialidocious";

const scrollsSideways = (page: Page) =>
  page.evaluate(() => {
    window.scrollTo({ left: 10_000, behavior: "instant" });
    const x = window.scrollX;
    window.scrollTo({ left: 0, behavior: "instant" });
    return x;
  });

// The case study's page title, and a project title on the grid's card. At
// 1280 a card's spill lands on its neighbour, not past the page, so the card
// is held at 320, where its column is the screen's.
const CASES = [
  { path: "/producing/ho2k", title: "main h1 [data-case-name]", widths: [1280, 320] },
  { path: "/producing", title: "main .type-display-card", widths: [320] },
];

for (const { path, title, widths } of CASES) {
  for (const width of widths) {
    test(
      `${path} at ${width}: a title of one long word does not scroll the page sideways`,
      {
        tag: "@smoke",
      },
      async ({ page }) => {
        await asReturningVisitor(page);
        await page.setViewportSize({ width, height: 900 });
        await page.goto(path);
        await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
        await page.evaluate(() => document.fonts.ready);
        const target = page.locator(title).first();
        await expect(target).toBeVisible();
        expect(await scrollsSideways(page), "the page scrolls before the title changes").toBe(0);
        await target.evaluate((el, text) => (el.textContent = text), LONG);
        // Control: the same word where nothing may break it scrolls the page,
        // so a 0 below is the title wrapping, not an instrument that cannot see.
        const control = await target.evaluate((el) => {
          (el as HTMLElement).style.overflowWrap = "normal";
          window.scrollTo({ left: 10_000, behavior: "instant" });
          const x = window.scrollX;
          window.scrollTo({ left: 0, behavior: "instant" });
          (el as HTMLElement).style.overflowWrap = "";
          return x;
        });
        expect(control, "the word does not overflow even unbroken").toBeGreaterThan(0);
        expect(await scrollsSideways(page)).toBe(0);
      },
    );
  }
}
