import { expect, test } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, asReturningVisitor, isPlaceholderRepo } from "./routes";

// Her three faces are self-hosted, and the display face sits behind one swap
// token (`--font-display`, app.css). Whatever family a role names must be a
// face the page actually loaded: a token pointed at a family with no
// @font-face, or a woff2 that fails to load, falls back to a system font with
// no error anywhere, and her logo is set in Arial.
const ROLES = [
  { path: "/about", what: "the logo", selector: "nav [data-wordmark]" },
  { path: "/about", what: "a hero header", selector: ".headlines" },
  { path: "/producing", what: "the positioning banner", selector: "main h2 + div p" },
  { path: "/producing", what: "the body", selector: "body" },
];

for (const { path, what, selector } of ROLES) {
  test(`${path}: ${what} is set in a face the page loaded`, { tag: "@smoke" }, async ({ page }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    await asReturningVisitor(page);
    await page.goto(path);
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    const result = await page
      .locator(selector)
      .first()
      .evaluate(async (el) => {
        await document.fonts.ready;
        const s = getComputedStyle(el);
        const first = s.fontFamily.split(",")[0].replace(/["']/g, "").trim();
        // Ask for it, so a face not yet used on the page is fetched too.
        await document.fonts.load(`${s.fontStyle} ${s.fontWeight} 16px "${first}"`).catch(() => []);
        const loaded = [...document.fonts].filter(
          (f) => f.family.replace(/["']/g, "") === first && f.status === "loaded",
        );
        return { first, loaded: loaded.length };
      });
    expect(result.loaded, `"${result.first}" has no loaded face`).toBeGreaterThan(0);
  });
}
