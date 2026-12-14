import { expect, test } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, asReturningVisitor, isPlaceholderRepo } from "./routes";

// A case study's title is wholly inside its hero, with room below it. The
// hero's text block had no bottom space, so the hero ended on the role line's
// baseline: where the first slice is a band on another ground (House of 2K's
// title block, on `surface`), "COMMERCIAL & EXPERIENTIAL CAMPAIGN" sat flush
// on the seam (the operator's screenshot, 2026-12-14). What a visitor sees is
// a line jammed against an edge, so the contract is relational: the last line
// of the title ends above where the next ground starts, by at least half its
// own height. No px value; the threshold is the text's.
// Every story is found from the Producing grid, so a new one is checked too.
test.skip(isPlaceholderRepo, "needs the real Prismic content");

for (const size of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
]) {
  test(
    `every case study at ${size.width} wide: the title ends inside its hero, with room below`,
    { tag: "@smoke" },
    async ({ page }) => {
      await asReturningVisitor(page);
      await page.setViewportSize(size);
      await page.goto("/producing");
      const paths = await page
        .locator("main a[href^='/producing/']")
        .evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href")!))]);
      // A pass needs stories measured.
      expect(paths.length).toBeGreaterThan(0);
      for (const path of paths) {
        await page.goto(path);
        await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
        const m = await page.evaluate(async () => {
          await document.fonts.ready;
          const h1 = document.querySelector("main header h1")!;
          const header = h1.closest("header")!;
          // The title's last block: the role line when there is one, else
          // the name.
          const last = h1.querySelector(":scope > span:last-of-type") ?? h1;
          // Where the next ground starts: the first slice after the header.
          // The hero ends at its own bottom edge, or at that slice's top if
          // the slice starts first.
          const first = header.nextElementSibling;
          const headerBottom = header.getBoundingClientRect().bottom;
          const edge = first
            ? Math.min(headerBottom, first.getBoundingClientRect().top)
            : headerBottom;
          const lastRect = last.getBoundingClientRect();
          return { room: edge - lastRect.bottom, lastHeight: lastRect.height };
        });
        const half = m.lastHeight / 2;
        expect(
          m.room,
          `${path}: the title's last line is flush on the next ground: room ${m.room} against half its line ${half}`,
        ).toBeGreaterThanOrEqual(half);
      }
    },
  );
}
