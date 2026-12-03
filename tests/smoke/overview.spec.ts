import { expect, test, type Page } from "@playwright/test";
import { axe } from "../interaction/axe";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "./routes";

// A project opens on all its stills at once, and any still opens full screen
// at that still (Julia's notes, 2026-12-03: "showcase scale and scope and then
// let people click into something if they want to see it full screen").
// Borderlands has the most stills, in three PhotoGrids.

const stills = (page: Page) => page.getByRole("button", { name: /^View full screen:/ });
const viewer = (page: Page) => page.getByRole("dialog", { name: /, stills$/ });

async function open(page: Page) {
  await page.goto("/producing/borderlands");
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
}

test.describe("the project overview", () => {
  test.skip(isPlaceholderRepo, "needs the Prismic repository wired");

  test(
    "shows every still once, and no PhotoGrid repeats them",
    { tag: "@smoke" },
    async ({ page }) => {
      await open(page);
      const count = await stills(page).count();
      expect(count).toBeGreaterThan(1);
      await expect(
        page.getByRole("heading", { name: new RegExp(`^${count} stills`) }),
      ).toBeVisible();
      // The PhotoGrids the overview gathered have left the story below it.
      await expect(page.locator('[data-slice-type="photo_grid"]')).toHaveCount(0);
    },
  );

  test(
    "a click opens the still that was clicked; Escape returns to it",
    { tag: "@smoke" },
    async ({ page }) => {
      await open(page);
      const third = stills(page).nth(2);
      await third.click();
      await expect(viewer(page)).toBeVisible();
      await expect(viewer(page).getByText(/^3 \/ \d+$/)).toBeVisible();
      await page.keyboard.press("ArrowRight");
      await expect(viewer(page).getByText(/^4 \/ \d+$/)).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(viewer(page)).toBeHidden();
      await expect(third).toBeFocused();
    },
  );

  test("the keyboard opens a still too", { tag: "@smoke" }, async ({ page }) => {
    await open(page);
    await stills(page).nth(1).focus();
    await page.keyboard.press("Enter");
    await expect(viewer(page).getByText(/^2 \/ \d+$/)).toBeVisible();
  });

  test("the open viewer passes axe", { tag: "@smoke" }, async ({ page }) => {
    await open(page);
    await stills(page).first().click();
    await expect(viewer(page).getByText(/^1 \/ \d+$/)).toBeVisible();
    const { violations } = await axe(page).include("dialog[open]").analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
  });
});

test.describe("the project overview by touch", () => {
  test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("a tap opens a still", { tag: "@smoke" }, async ({ page }) => {
    await open(page);
    const second = stills(page).nth(1);
    await second.scrollIntoViewIfNeeded();
    await second.tap();
    await expect(viewer(page).getByText(/^2 \/ \d+$/)).toBeVisible();
  });
});
