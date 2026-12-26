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
// 24px is checked at 320, 390 and 900 wide: the name no longer wraps at 320 or
// 390 since julia-johnson#138 (the bar is sized to hold it on one line).

test.skip(isPlaceholderRepo, "her nav needs the wired repository");

// The last field says whether the menu is taller than the screen there, so
// that row's scrolled half has a scroll to check; a row that stops
// overflowing fails here instead of silently skipping it.
for (const [fontSize, width, height, overflows] of [
  [16, 390, 844, false],
  [24, 900, 400, true],
  [24, 390, 400, true],
  [24, 320, 400, true],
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
    expect(
      await menu.evaluate((el) => el.scrollHeight > el.clientHeight),
      "the menu is taller than the screen",
    ).toBe(overflows);
    // Where it scrolls, in a designed bar, never the browser's own (#151).
    if (overflows) {
      const bar = await menu.evaluate((el) => {
        const cs = getComputedStyle(el);
        return { width: cs.scrollbarWidth, colour: cs.scrollbarColor };
      });
      expect(["auto", "none"]).not.toContain(bar.width);
      expect(bar.colour).not.toBe("auto");
    }
    for (const scrolled of overflows ? [false, true] : [false]) {
      if (scrolled) {
        await menu.evaluate((el) => el.scrollTo({ top: 10_000, behavior: "instant" }));
        expect(await menu.evaluate((el) => el.scrollTop), "the menu scrolled").toBeGreaterThan(0);
      }
      const closeAt = centre(await close.boundingBox());
      expect(Math.abs(closeAt.x - openAt.x), `x, scrolled: ${scrolled}`).toBeLessThanOrEqual(1);
      expect(Math.abs(closeAt.y - openAt.y), `y, scrolled: ${scrolled}`).toBeLessThanOrEqual(1);
    }
  });

// A short landscape phone: the menu's column is taller than the screen, so the
// centring decides what the scroll origin hides. With plain `center` the first
// item sat above the top of the menu, where no scroll can reach it, and under
// the Close (julia-johnson#144 review; `justify-content: safe center`).
test("at 667×375 with a 24px default, the first menu item is below the Close, scrolled to the top", async ({
  page,
}) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Page.enable");
  await cdp.send("Page.setFontSizes", { fontSizes: { standard: 24, fixed: 24 } });
  await asReturningVisitor(page);
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto("/about");
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole("button", { name: "Open menu" }).click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu).toBeVisible();
  await menu.evaluate((el) => el.scrollTo({ top: 0, behavior: "instant" }));
  const close = await menu.getByRole("button", { name: "Close menu" }).boundingBox();
  const first = await menu.getByRole("link").first().boundingBox();
  expect(first, "a menu link").not.toBeNull();
  expect(close, "the Close").not.toBeNull();
  expect(first!.y, "the first item's top is on screen").toBeGreaterThanOrEqual(0);
  expect(first!.y, "the first item is below the Close").toBeGreaterThanOrEqual(
    close!.y + close!.height,
  );
});
