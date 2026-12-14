import { expect, test } from "@playwright/test";
import pkg from "../../package.json" with { type: "json" };
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo, asReturningVisitor } from "./routes";

// Reflow (WCAG 1.4.10): at 320 wide, with a reader's 24px default size, no
// page scrolls sideways. Each defect here was one element that could not
// shrink or wrap: Privacy's email address (julia-johnson#80, 56px past the
// screen) and Amazon's carousel controls (#126, 19px). The routes are the
// a11y gate's own list, so a page added there is held to this too.
//
// Asked with scrollTo, not scrollWidth alone: body's `overflow-x: clip`
// stops a wheel but not a script, a focus move or find-in-page, and the
// control below proves the instrument can see a scroll at all.

test.skip(isPlaceholderRepo, "her routes need the wired repository");

const ROUTES: string[] = pkg.reddoor.a11yRoutes;

for (const path of ROUTES) {
  test(
    `${path} at 320 with a 24px default size does not scroll sideways`,
    {
      tag: "@smoke",
    },
    async ({ page }) => {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Page.enable");
      await cdp.send("Page.setFontSizes", { fontSizes: { standard: 24, fixed: 24 } });
      await asReturningVisitor(page);
      await page.setViewportSize({ width: 320, height: 568 });
      await page.goto(path);
      await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
      await page.evaluate(() => document.fonts.ready);
      // The larger default took: the root font size follows it past the
      // browser's 16px (no exact value, so a designed root size cannot fail it).
      expect(
        await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize)),
      ).toBeGreaterThan(16);
      const control = await page.evaluate(() => {
        const probe = document.createElement("div");
        probe.style.cssText = "width: calc(100vw + 200px); height: 1px";
        document.body.append(probe);
        window.scrollTo({ left: 10_000, behavior: "instant" });
        const x = window.scrollX;
        probe.remove();
        window.scrollTo({ left: 0, behavior: "instant" });
        return x;
      });
      expect(control, "the probe could not make the page scroll").toBeGreaterThan(0);
      const scrolled = await page.evaluate(() => {
        window.scrollTo({ left: 10_000, behavior: "instant" });
        return window.scrollX;
      });
      expect(scrolled).toBe(0);
    },
  );
}
