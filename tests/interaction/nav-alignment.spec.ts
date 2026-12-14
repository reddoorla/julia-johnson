import { expect, test } from "@playwright/test";
import {
  HYDRATED,
  HYDRATION_TIMEOUT,
  isPlaceholderRepo,
  asReturningVisitor,
} from "../smoke/routes";

// Scaffold tier: geometry. The nav's row sits in the content's column, so the
// wordmark shares the content's left edge and the nav's last item its right
// edge at every width, and the footer's JJ the same left edge
// (reddoorla/julia-johnson#35: above about 1344px the bar was full-bleed with
// its own gutters, and at 1440 the wordmark sat at 32px with the content and
// footer at 104.5px). The content's column is the first `max-w-7xl` box in
// <main>, read by its resolved max-width (80rem).
test.skip(isPlaceholderRepo, "her nav and pages need the wired repository");

for (const path of ["/about", "/producing/ho2k"]) {
  for (const width of [390, 900, 1280, 1344, 1440, 1920]) {
    test(`${path} at ${width}: the nav's row shares the content's edges`, async ({ page }) => {
      await asReturningVisitor(page);
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
      const m = await page.evaluate(() => {
        const nav = document.querySelector("nav[data-swap-keep]")!;
        const shown = [...nav.querySelectorAll("a, button")].filter(
          (e) => (e as HTMLElement).getClientRects().length > 0,
        );
        const column = [...document.querySelectorAll("main *")].find(
          (e) => getComputedStyle(e).maxWidth === "1280px" && e.getBoundingClientRect().width > 0,
        )!;
        const box = column.getBoundingClientRect();
        const cs = getComputedStyle(column);
        return {
          wordmark: nav.querySelector("[data-wordmark]")!.getBoundingClientRect().left,
          navRight: shown[shown.length - 1].getBoundingClientRect().right,
          contentLeft: box.left + parseFloat(cs.paddingLeft),
          contentRight: box.right - parseFloat(cs.paddingRight),
          footerMark: document.querySelector("footer [data-jj-mark]")!.getBoundingClientRect().left,
        };
      });
      expect(Math.abs(m.wordmark - m.contentLeft), JSON.stringify(m)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(m.navRight - m.contentRight), JSON.stringify(m)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(m.footerMark - m.contentLeft), JSON.stringify(m)).toBeLessThanOrEqual(0.5);
    });
  }
}
