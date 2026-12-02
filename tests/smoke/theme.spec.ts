import { expect, test, type Page } from "@playwright/test";
import pkg from "../../package.json" with { type: "json" };
import { axe } from "../interaction/axe";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "./routes";

// Night and Day (the operator, 2026-12-02: "can you add a light dark toggle?").
// Night is the default; Day is a visitor's choice, remembered, and painted
// before first paint by the head script in src/app.html. The script is held to
// the site's CSP by a hash, so these run with the CSP live.

const KEY = "jj-theme";
const theme = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme ?? null);
const storeDay = (page: Page) => page.addInitScript((key) => localStorage.setItem(key, "day"), KEY);

test.describe("the theme toggle", () => {
  test.skip(isPlaceholderRepo, "her nav and routes need the wired repository");

  test(
    "a first visit is Night, even where the system asks for light",
    { tag: "@smoke" },
    async ({ browser }) => {
      const context = await browser.newContext({ colorScheme: "light" });
      const page = await context.newPage();
      await page.goto("/about");
      await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
      expect(await theme(page)).toBeNull();
      await expect(page.getByRole("button", { name: "Light theme" })).toHaveAttribute(
        "aria-pressed",
        "false",
      );
      await context.close();
    },
  );

  test(
    "the keyboard turns Day on and off, and the choice survives a reload",
    { tag: "@smoke" },
    async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto("/about");
      await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
      const toggle = page.getByRole("navigation").getByRole("button", { name: "Light theme" });
      await toggle.focus();
      await page.keyboard.press("Enter");
      await expect(toggle).toHaveAttribute("aria-pressed", "true");
      expect(await theme(page)).toBe("day");

      await page.reload();
      await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
      expect(await theme(page)).toBe("day");
      await expect(toggle).toHaveAttribute("aria-pressed", "true");

      await toggle.focus();
      await page.keyboard.press("Space");
      await expect(toggle).toHaveAttribute("aria-pressed", "false");
      await page.reload();
      await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
      expect(await theme(page)).not.toBe("day");
    },
  );

  test("the phone menu carries the toggle too", { tag: "@smoke" }, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/about");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    await page.getByRole("button", { name: "Open menu" }).click();
    const toggle = page.getByRole("dialog", { name: "Menu" }).getByRole("button", {
      name: "Light theme",
    });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(await theme(page)).toBe("day");
  });

  // The head script, not hydration, must set Day: with the app's own scripts
  // refused, nothing but app.html's inline script can write the attribute, and
  // it runs only if the CSP allows it.
  test(
    "a stored Day is on <html> before any app script runs, under the CSP",
    { tag: "@smoke" },
    async ({ page }) => {
      const refused: string[] = [];
      page.on("console", (m) => {
        if (/Content Security Policy/i.test(m.text())) refused.push(m.text());
      });
      await page.route(/\/(_app|src|node_modules|@vite|@fs|@id|\.svelte-kit)\//, (r) => r.abort());
      await storeDay(page);
      await page.goto("/about");
      await expect(page.locator(HYDRATED)).not.toBeAttached();
      expect(await theme(page)).toBe("day");
      expect(refused).toEqual([]);
    },
  );

  test(
    "without JavaScript the page is Night, with no toggle",
    { tag: "@smoke" },
    async ({ browser }) => {
      const context = await browser.newContext({ javaScriptEnabled: false });
      const page = await context.newPage();
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto("/about");
      expect(await page.locator("html").getAttribute("data-theme")).toBeNull();
      await expect(page.locator("[data-theme-toggle]")).toBeHidden();
      await context.close();
    },
  );

  // The a11y gate (`pnpm test:a11y`) audits Night. This audits Day on the same
  // routes, the same tags, plus a hovered footer link (the footer stays black
  // and its links turn muted on hover) and, at 390, the open menu. The photo
  // viewer has its own test below.
  test("every page is AA in Day", { tag: "@smoke" }, async ({ page }) => {
    test.setTimeout(5 * 60_000);
    await storeDay(page);
    const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
    const found: string[] = [];
    const audit = async (where: string) => {
      await page.addStyleTag({
        content: "*,*::before,*::after{transition:none!important;animation:none!important;}",
      });
      const { violations, incomplete } = await axe(page).withTags(tags).analyze();
      for (const v of violations)
        found.push(`${where} ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
      // axe files text the same colour as its ground (1:1) as "incomplete",
      // not a violation, in case it is hidden on purpose. A theme swap that
      // misses a `text-white` makes exactly that, so it fails here.
      const contrast = incomplete.find((v) => v.id === "color-contrast")?.nodes ?? [];
      for (const n of contrast) {
        const keys = n.any.map((c) => (c.data as { messageKey?: string } | null)?.messageKey);
        if (keys.includes("equalRatio")) found.push(`${where} 1:1 text: ${n.target.join(" ")}`);
      }
    };
    for (const path of pkg.reddoor.a11yRoutes) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);
      expect(await theme(page), path).toBe("day");
      await audit(path);
    }

    await page.goto("/privacy");
    await page.getByRole("contentinfo").getByRole("link", { name: "Privacy Policy" }).hover();
    await audit("/privacy, a footer link hovered");

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
    await audit("/, menu open at 390");

    expect(found).toEqual([]);
  });

  // The viewer is black in both themes. No photo has a caption yet, and the
  // caption is the viewer's one muted text, so one is written into /nairobi's
  // page data (as photo-viewer-fit.spec.ts does; the rewrite needs the CSP
  // bypassed, since it changes a page kit hashed).
  test(
    "the photo viewer stays Night on a Day page, caption included",
    { tag: "@smoke" },
    async ({ browser }) => {
      const context = await browser.newContext({ bypassCSP: true });
      const page = await context.newPage();
      await storeDay(page);
      const caption = "Nairobi on the trail above the dry wash, an hour before sunset.";
      await page.route("**/nairobi", async (route) => {
        const res = await route.fetch();
        const body = (await res.text()).replaceAll(
          "caption:null",
          `caption:${JSON.stringify(caption)}`,
        );
        await route.fulfill({ response: res, body });
      });
      await page.goto("/nairobi");
      await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
      expect(await theme(page)).toBe("day");
      const viewer = page.getByRole("dialog", { name: "Photo viewer" });
      await expect(async () => {
        await page
          .getByRole("button", { name: /^Open larger:/ })
          .first()
          .click();
        await expect(viewer).toBeVisible({ timeout: 1000 });
      }).toPass({ timeout: 20_000 });
      await expect(viewer.getByText(caption)).toBeVisible();
      await page.addStyleTag({
        content: "*,*::before,*::after{transition:none!important;animation:none!important;}",
      });
      const { violations } = await axe(page)
        .include(".photo-viewer")
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      const found = violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" "))}`);
      expect(found).toEqual([]);
      await context.close();
    },
  );
});
