import { expect, test } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo, smokeRoutes } from "./routes";

// Julia Johnson's site: what a visitor would call a bug if it went missing.

// The site is not white-labelled (worker brief, 2026-12-01): the footer credits
// Reddoor and links to reddoorla.com. /privacy is a static route, so this runs
// before Prismic is wired too.
for (const path of isPlaceholderRepo ? ["/privacy"] : ["/", "/privacy"]) {
  test(`${path} credits Reddoor in the footer`, { tag: "@smoke" }, async ({ page }) => {
    await page.goto(path);
    const credit = page.getByRole("contentinfo").getByRole("link", { name: /site by reddoor/i });
    await expect(credit).toBeVisible();
    await expect(credit).toHaveAttribute("href", "https://reddoorla.com");
  });
}

test.describe("with her content", () => {
  test.skip(isPlaceholderRepo, "needs the Prismic repository wired");

  test("the nav reaches all four pages", { tag: "@smoke" }, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    const nav = page.getByRole("navigation").first();
    for (const [name, path] of [
      ["About", "/about"],
      ["Producing", "/producing"],
      ["Nairobi", "/nairobi"],
    ]) {
      await nav.getByRole("link", { name, exact: true }).click();
      await expect(page).toHaveURL(path);
      await expect(page.getByRole("main")).not.toBeEmpty();
    }
    await expect(nav.getByRole("link", { name: "Email", exact: true })).toHaveAttribute(
      "href",
      /^mailto:/,
    );
    await nav.getByRole("link", { name: "Home" }).click();
    await expect(page).toHaveURL("/");
  });

  test("a case study's Previous and Next links resolve", { tag: "@smoke" }, async ({ page }) => {
    await page.goto("/producing");
    const first = page.getByRole("main").getByRole("listitem").getByRole("link").first();
    const firstHref = await first.getAttribute("href");
    expect(firstHref).toMatch(/^\/producing\/[\w-]+$/);
    await first.click();
    await expect(page).toHaveURL(firstHref!);

    const more = page.getByRole("navigation", { name: "More case studies" });
    const next = more.getByRole("link", { name: /next/i });
    const nextHref = await next.getAttribute("href");
    expect(nextHref).toMatch(/^\/producing\/[\w-]+$/);
    expect(nextHref).not.toBe(firstHref);
    const response = await page.request.get(nextHref!);
    expect(response.status()).toBe(200);
    await next.click();
    await expect(page).toHaveURL(nextHref!);
    await expect(more.getByRole("link", { name: /previous/i })).toHaveAttribute("href", firstHref!);
  });
});

// Nothing scrolls sideways at 390 (the brief's bar for mobile). Asked with
// scrollTo, as tests/interaction/no-sideways-scroll.spec.ts does, with the
// same control: a too-wide probe must move it, or the instrument is blind.
for (const route of smokeRoutes.filter((r) => (r.expectStatus ?? 200) === 200)) {
  test(`${route.path} does not scroll sideways at 390`, { tag: "@smoke" }, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(route.path);
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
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
    expect(control).toBeGreaterThan(0);
    const scrolled = await page.evaluate(() => {
      window.scrollTo({ left: 10_000, behavior: "instant" });
      return window.scrollX;
    });
    expect(scrolled).toBe(0);
  });
}
