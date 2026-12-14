import { expect, test } from "@playwright/test";
import {
  HYDRATED,
  HYDRATION_TIMEOUT,
  isPlaceholderRepo,
  asReturningVisitor,
} from "../smoke/routes";

// Scaffold tier: the page being left loses its current-page underline while a
// tapped menu link loads, so the tapped link is the only underlined one. Held
// on the computed underline, not on a class name, so a restyle keeps it.
test.skip(isPlaceholderRepo, "her nav and routes need the wired repository");

test("at 390 on /about, while Producing loads from the menu, only Producing is underlined", async ({
  page,
}) => {
  await asReturningVisitor(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/about");
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });

  // Hold the Producing page's data for 1.5s so the pending state is observable.
  // SvelteKit requests `/producing/__data.json?x-sveltekit-invalidated=...`, so a
  // glob on the whole URL never matches; match on the pathname instead.
  await page.route(
    (url) => url.pathname === "/producing/__data.json",
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    },
  );

  await page.getByRole("button", { name: "Open menu" }).click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu.getByRole("link", { name: "About", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await menu.getByRole("link", { name: "Producing", exact: true }).click();
  // The menu says the tap was taken: the pending label is up while the data loads.
  await expect(page.getByRole("status").filter({ hasText: "Opening" })).toContainText(
    "Opening Producing",
  );

  const underlined = await menu
    .getByRole("link")
    .evaluateAll((links) =>
      links
        .filter((el) => getComputedStyle(el).textDecorationLine.includes("underline"))
        .map((el) => el.textContent?.trim()),
    );
  expect(underlined, "the links underlined while the tap loads").toEqual(["Producing"]);
});
