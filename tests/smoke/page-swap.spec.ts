import { expect, test, type Page } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "./routes";

// The page swap (src/lib/utils/pageSwap.ts). The operator, 2026-12-02: "carry
// the nav between pages, it should be in the layout and not transition every
// time". What he saw was TransitionOverlay: a full-screen black sheet over every
// client navigation, nav and footer included. A visitor would call any of these
// a bug: the nav blacked out or replaced on a page change, motion for someone
// who asked for none, and keyboard focus left stranded after the phone menu
// takes them to a page. How the swap looks (a cross-fade, the menu held into
// it) is a design choice, so it is pinned in the scaffold tier
// (tests/interaction/page-swap-frames.spec.ts), not here.

/** Records, from before the first paint, every view transition the page starts
 *  (and whether the phone menu was still open when it did), and every element
 *  inserted over the nav: fixed, and covering the nav's middle. */
async function watch(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as {
      __swaps: { menuOpen: boolean }[];
      __covers: string[];
    };
    w.__swaps = [];
    w.__covers = [];
    const start = document.startViewTransition?.bind(document);
    if (start) {
      document.startViewTransition = ((update: () => Promise<void>) => {
        w.__swaps.push({ menuOpen: !!document.getElementById("nav-menu") });
        return start(update);
      }) as typeof document.startViewTransition;
    }
    new MutationObserver((records) => {
      const nav = document.querySelector("nav");
      if (!nav) return;
      const r = nav.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      for (const rec of records) {
        for (const node of rec.addedNodes) {
          if (!(node instanceof HTMLElement) || nav.contains(node) || node.id === "nav-menu") {
            continue;
          }
          if (getComputedStyle(node).position !== "fixed") continue;
          const b = node.getBoundingClientRect();
          if (b.left <= x && b.right >= x && b.top <= y && b.bottom >= y) {
            w.__covers.push(node.outerHTML.slice(0, 120));
          }
        }
      }
    }).observe(document, { childList: true, subtree: true });
  });
}

const swaps = (page: Page) =>
  page.evaluate(() => (window as unknown as { __swaps: { menuOpen: boolean }[] }).__swaps);
const covers = (page: Page) =>
  page.evaluate(() => (window as unknown as { __covers: string[] }).__covers);

async function home(page: Page) {
  await page.goto("/");
  await page.locator(HYDRATED).waitFor({ state: "attached", timeout: HYDRATION_TIMEOUT });
}

test.describe("the page swap", () => {
  test.skip(isPlaceholderRepo, "needs her pages");

  test(
    "a page change keeps the same nav and puts nothing over it",
    { tag: "@smoke" },
    async ({ page }) => {
      // The shared config asks every test for reduced motion; this one is about
      // the motion, so it asks for none.
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.setViewportSize({ width: 1280, height: 800 });
      await watch(page);
      await home(page);
      await page.locator("nav").evaluate((n) => n.setAttribute("data-kept", ""));
      await page.getByRole("navigation").getByRole("link", { name: "About" }).click();
      await expect(page).toHaveURL(/\/about$/);
      await expect(page.locator("nav[data-kept]")).toHaveCount(1);
      expect(await covers(page)).toEqual([]);
    },
  );

  test(
    "with reduced motion the page swaps at once, no cross-fade",
    { tag: "@smoke" },
    async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await watch(page);
      await home(page);
      await page.getByRole("navigation").getByRole("link", { name: "About" }).click();
      await expect(page).toHaveURL(/\/about$/);
      await expect(page.getByRole("main")).toContainText(/Creative Producer/);
      expect(await swaps(page)).toEqual([]);
      expect(await covers(page)).toEqual([]);
    },
  );

  test(
    "on a phone a menu link closes the menu, and focus starts at the top of the new page",
    { tag: "@smoke" },
    async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.setViewportSize({ width: 390, height: 844 });
      await watch(page);
      await home(page);
      await page.getByRole("button", { name: /open menu/i }).click();
      const menu = page.getByRole("dialog", { name: "Menu" });
      await menu.getByRole("link", { name: "About" }).focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/about$/);
      await expect(menu).toHaveCount(0);
      expect(await covers(page)).toEqual([]);
      await expect
        .poll(() => page.evaluate(() => document.activeElement === document.body))
        .toBe(true);
      await page.keyboard.press("Tab");
      await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
    },
  );

  test(
    "a menu link to the page already showing just closes the menu",
    { tag: "@smoke" },
    async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto("/about");
      await page.locator(HYDRATED).waitFor({ state: "attached", timeout: HYDRATION_TIMEOUT });
      await page.getByRole("button", { name: /open menu/i }).click();
      const menu = page.getByRole("dialog", { name: "Menu" });
      await menu.getByRole("link", { name: "About" }).click();
      await expect(menu).toHaveCount(0);
      await expect(page.getByRole("button", { name: /open menu/i })).toBeFocused();
    },
  );
});
