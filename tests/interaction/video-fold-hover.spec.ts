import { expect, test } from "@playwright/test";
import {
  HYDRATED,
  HYDRATION_TIMEOUT,
  asReturningVisitor,
  isPlaceholderRepo,
} from "../smoke/routes";

// Scaffold: hovering a wall's "Show more" fold must not firm up every play
// mark inside it. A plain `group-hover` on the mark matched the <details>'s
// own `group` class, so one hover lit all 21 (review round 1, 2026-12-14).
// Computed style, so it stays out of the gate.
test("/producing/adidab: hovering the open fold leaves its play marks at rest", async ({
  page,
}) => {
  test.skip(isPlaceholderRepo, "needs the real Prismic content");
  await page.setViewportSize({ width: 1280, height: 900 });
  await asReturningVisitor(page);
  await page.goto("/producing/adidab");
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });

  const summary = page.locator("main details > summary").first();
  await summary.click();
  await summary.hover();
  const mark = page.locator("main details button span[aria-hidden='true']").first();
  await mark.scrollIntoViewIfNeeded();
  await summary.hover();
  const bg = await mark.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).toBe("rgba(0, 0, 0, 0)");
});

// The known-good control for the spec above: hover and keyboard focus do firm
// a tile's own mark up (the brief: "keyboard focus must show what hover shows").
test("/producing/adidab: hovering or focusing a tile firms its own mark up", async ({ page }) => {
  test.skip(isPlaceholderRepo, "needs the real Prismic content");
  await page.setViewportSize({ width: 1280, height: 900 });
  await asReturningVisitor(page);
  await page.goto("/producing/adidab");
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });

  const tile = page.locator("main button[aria-label^='Play video: ']").first();
  const mark = tile.locator("span[aria-hidden='true']");
  const bg = () => mark.evaluate((el) => getComputedStyle(el).backgroundColor);
  await tile.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  expect(await bg()).toBe("rgba(0, 0, 0, 0)");
  await tile.hover();
  expect(await bg()).not.toBe("rgba(0, 0, 0, 0)");
  await page.mouse.move(0, 0);
  await tile.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  expect(await bg()).not.toBe("rgba(0, 0, 0, 0)");
});
