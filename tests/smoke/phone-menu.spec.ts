import { expect, test, type Page } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, asReturningVisitor, isPlaceholderRepo } from "./routes";

// The phone menu with a reader's 24px default size (WCAG 1.4.4 and 1.4.10),
// julia-johnson#52. At 320 wide, "PRODUCING" was 54px and ran past both edges
// of the menu, its first letter cut off where the centred column could not
// scroll back to it. And once the menu scrolled, its Close went with the
// links, off the top of the screen.

test.skip(isPlaceholderRepo, "her nav needs the wired repository");

async function openMenuAt(page: Page, width: number, height: number) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Page.enable");
  await cdp.send("Page.setFontSizes", { fontSizes: { standard: 24, fixed: 24 } });
  await asReturningVisitor(page);
  await page.setViewportSize({ width, height });
  await page.goto("/about");
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
  await page.evaluate(() => document.fonts.ready);
  // The larger default took. No exact value: a designed root size must not
  // fail this, only a default that did not take at all.
  expect(
    parseFloat(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)),
  ).toBeGreaterThan(16);
  await page.getByRole("button", { name: "Open menu" }).click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu).toBeVisible();
  return menu;
}

test(
  "at 320 with a 24px default size, every phone menu item is wholly on screen",
  { tag: "@smoke" },
  async ({ page }) => {
    const menu = await openMenuAt(page, 320, 568);
    const links = menu.getByRole("link");
    await expect(links.first()).toBeVisible();
    for (const link of await links.all()) {
      await link.scrollIntoViewIfNeeded();
      await expect(link).toBeInViewport({ ratio: 1 });
    }
    // Nothing in the menu is off to the side for a scroll to reach.
    const sideways = await menu.evaluate((el) => {
      el.scrollTo({ left: 10_000, behavior: "instant" });
      return el.scrollLeft;
    });
    expect(sideways).toBe(0);
  },
);

test(
  "with a 24px default size, the menu's Close stays on screen when the menu scrolls",
  { tag: "@smoke" },
  async ({ page }) => {
    const menu = await openMenuAt(page, 320, 400);
    const scrolled = await menu.evaluate((el) => {
      el.scrollTo({ top: 10_000, behavior: "instant" });
      return el.scrollTop;
    });
    // The instrument: at this size the menu does scroll, or this proves nothing.
    expect(scrolled).toBeGreaterThan(0);
    const close = menu.getByRole("button", { name: "Close menu" });
    await expect(close).toBeInViewport({ ratio: 1 });
  },
);

// The operator's rule (2026-12-08): no native scrollbar inside the page. With
// py-20 the menu held 606px in 568 at a 24px default and scrolled inside
// itself (julia-johnson#52).
test(
  "at 320×568 with a 24px default size, nothing in the open menu scrolls inside itself",
  { tag: "@smoke" },
  async ({ page }) => {
    await openMenuAt(page, 320, 568);
    const scrollers = () =>
      page.evaluate(() =>
        [...document.querySelectorAll("#nav-menu, #nav-menu *")]
          .filter((el) => {
            const cs = getComputedStyle(el);
            return (
              (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight) ||
              (/(auto|scroll)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth)
            );
          })
          .map((el) => el.id || el.tagName),
      );
    // The instrument: made to overflow, the menu is found.
    await page.evaluate(() => {
      const probe = document.createElement("div");
      probe.id = "probe";
      probe.style.cssText = "height: 2000px; flex: none";
      document.getElementById("nav-menu")!.append(probe);
    });
    expect(await scrollers(), "the probe made the menu scroll").toContain("nav-menu");
    await page.evaluate(() => document.getElementById("probe")!.remove());
    expect(await scrollers()).toEqual([]);
  },
);
