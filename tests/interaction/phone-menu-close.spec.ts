import { expect, test } from "@playwright/test";
import {
  HYDRATED,
  HYDRATION_TIMEOUT,
  asReturningVisitor,
  isPlaceholderRepo,
} from "../smoke/routes";

// Scaffold tier (geometry): the phone menu's Close sits over the Open it
// replaces, at a 16px and a 24px default size, and stays there when the menu
// scrolls (julia-johnson#52: with a 24px default the Close sat 1.5px low,
// moved 15px left by the menu's scrollbar, and scrolled away with the links).
// 900 wide for 24px: at 320 and 390 her name still wraps onto two lines at
// that size on staging, a taller bar (julia-johnson#138 fixes that).

test.skip(isPlaceholderRepo, "her nav needs the wired repository");

for (const [fontSize, width, height] of [
  [16, 390, 844],
  [24, 900, 400],
] as const)
  test(`at ${width}×${height} with a ${fontSize}px default, the Close is over the Open, scrolled or not`, async ({
    page,
  }) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Page.enable");
    await cdp.send("Page.setFontSizes", { fontSizes: { standard: fontSize, fixed: fontSize } });
    await asReturningVisitor(page);
    await page.setViewportSize({ width, height });
    await page.goto("/about");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    await page.evaluate(() => document.fonts.ready);
    const centre = (b: { x: number; y: number; width: number; height: number } | null) => ({
      x: b!.x + b!.width / 2,
      y: b!.y + b!.height / 2,
    });
    const openAt = centre(await page.getByRole("button", { name: "Open menu" }).boundingBox());
    await page.getByRole("button", { name: "Open menu" }).click();
    const menu = page.getByRole("dialog", { name: "Menu" });
    const close = menu.getByRole("button", { name: "Close menu" });
    await expect(close).toBeVisible();
    for (const scrolled of [false, true]) {
      if (scrolled) await menu.evaluate((el) => el.scrollTo({ top: 10_000, behavior: "instant" }));
      const closeAt = centre(await close.boundingBox());
      expect(Math.abs(closeAt.x - openAt.x), `x, scrolled: ${scrolled}`).toBeLessThanOrEqual(1);
      expect(Math.abs(closeAt.y - openAt.y), `y, scrolled: ${scrolled}`).toBeLessThanOrEqual(1);
    }
  });
