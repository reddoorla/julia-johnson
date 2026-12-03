import { expect, test } from "@playwright/test";
import {
  asReturningVisitor,
  CASE_STUDY_UIDS,
  HYDRATED,
  HYDRATION_TIMEOUT,
  isPlaceholderRepo,
} from "./routes";

// The home page opens on the work (Julia's notes, 2026-12-03): every project
// the Producing page lists is a link from the home page's Work section, in
// each of the three directions.
test("the home page's work links every project", { tag: "@smoke" }, async ({ page }) => {
  test.skip(isPlaceholderRepo, "needs her projects");
  await asReturningVisitor(page);
  await page.goto("/");
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
  const work = page.getByRole("region", { name: "Work" });
  for (const uid of CASE_STUDY_UIDS) {
    await expect(work.locator(`a[href="/producing/${uid}"]`).first()).toBeAttached();
  }
});
