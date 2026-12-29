import { expect, test, type Page } from "@playwright/test";
import { over, ratio, rgbaIn, type Rgba } from "../interaction/contrast";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo, asReturningVisitor } from "./routes";

// The nav: which page it says is showing (julia-johnson#40), and that what it
// draws is readable on its own ground in both themes (#48: the bar is the
// page's ground, black on Night and white on Day). Contracts only: the
// attribute a screen reader reads, and contrast held to AA's floors (4.5:1
// for text, 3:1 for the toggle's parts and the focus ring), never a colour.

test.skip(isPlaceholderRepo, "her nav and routes need the wired repository");

const WHITE: Rgba = [255, 255, 255, 1];
const BLACK: Rgba = [0, 0, 0, 1];

const PAGES = [
  ["/about", "About"],
  ["/producing", "Producing"],
  ["/contact", "Contact"],
] as const;

const open = async (page: Page, path: string, theme: "night" | "day", width: number) => {
  await asReturningVisitor(page);
  if (theme === "day") await page.addInitScript(() => localStorage.setItem("jj-theme", "day"));
  await page.setViewportSize({ width, height: 844 });
  await page.goto(path);
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
};

test.describe("the nav names the current page", () => {
  for (const [path, name] of PAGES) {
    test(
      `on ${path}, ${name} and only ${name} is the current page`,
      { tag: "@smoke" },
      async ({ page }) => {
        await open(page, path, "night", 1280);
        const nav = page.getByRole("navigation").first();
        await expect(nav.getByRole("link", { name, exact: true })).toHaveAttribute(
          "aria-current",
          "page",
        );
        await expect(page.locator('[aria-current="page"]')).toHaveCount(1);

        // The phone menu says the same.
        await page.setViewportSize({ width: 390, height: 844 });
        await page.getByRole("button", { name: "Open menu" }).click();
        const menu = page.getByRole("dialog", { name: "Menu" });
        await expect(menu.getByRole("link", { name, exact: true })).toHaveAttribute(
          "aria-current",
          "page",
        );
        await expect(menu.locator('[aria-current="page"]')).toHaveCount(1);
      },
    );
  }

  test(
    "a case study marks Producing as its section, not as the page",
    { tag: "@smoke" },
    async ({ page }) => {
      await open(page, "/producing/ho2k", "night", 1280);
      const nav = page.getByRole("navigation").first();
      await expect(nav.getByRole("link", { name: "Producing", exact: true })).toHaveAttribute(
        "aria-current",
        "true",
      );
      await expect(nav.locator('[aria-current="page"]')).toHaveCount(0);
    },
  );
});

/** Contrast of every part of the bar against the bar's own ground. The bar is
 *  a little translucent, so its ground is taken at its worst: composited over
 *  white and over black, whichever reads lower. */
const measureBar = async (page: Page, root: string, ring = "") => {
  const bar = page.locator(root).first();
  const read = await bar.evaluate((el) => {
    const shown = (e: Element) => (e as HTMLElement).getClientRects().length > 0;
    const text = [...el.querySelectorAll("a")].filter(shown).map((a) => ({
      what: (a.getAttribute("aria-label") ?? a.textContent ?? "").trim(),
      paint: getComputedStyle(a).color,
    }));
    const marks = [
      ...el.querySelectorAll(
        '[data-theme-toggle], [data-theme-toggle] svg, [data-testid="theme-switch"], [data-testid="theme-switch"] > span, button[aria-label$="menu"] svg',
      ),
    ]
      .filter(shown)
      .map((e) => {
        const cs = getComputedStyle(e);
        // A mark is drawn in its stroke or its border, both currentColor here;
        // a filled or outlined part is read from what it paints.
        const paint =
          e.tagName.toLowerCase() === "svg"
            ? cs.color
            : cs.borderTopWidth !== "0px"
              ? cs.borderTopColor
              : cs.color;
        return { what: e.getAttribute("data-testid") ?? e.tagName, paint };
      });
    return { ground: getComputedStyle(el).backgroundColor, text, marks };
  });
  const parts = [...read.text, ...read.marks];
  const [ground, ...paints] = await rgbaIn(bar, [
    read.ground,
    ...parts.map((p) => p.paint),
    ...(ring ? [ring] : []),
  ]);
  const grounds = [WHITE, BLACK].map((page) => over(ground, page));
  const worst = (paint: Rgba) => Math.min(...grounds.map((g) => ratio(over(paint, g), g)));
  const seen = parts.map(({ what }, i) => ({ what, ratio: worst(paints[i]) }));
  return {
    text: seen.slice(0, read.text.length),
    marks: seen.slice(read.text.length),
    ring: ring ? worst(paints[parts.length]) : 0,
  };
};

test.describe("the nav is readable on its own ground", () => {
  // The ring is read the instant a link takes focus. The shared harness forces
  // "reduce", and under it app.css sets transition-duration to 0.01ms, so the
  // outline starts a real transition and a same-frame read returns its first
  // value (3px, currentColor), not the ring the sheet draws. Read at rest.
  test.use({ contextOptions: { reducedMotion: "no-preference" } });
  for (const theme of ["night", "day"] as const) {
    test(
      `in ${theme}: links 4.5:1, the toggle and the focus ring 3:1, bar and phone menu`,
      { tag: "@smoke" },
      async ({ page }) => {
        await open(page, "/about", theme, 1280);
        const bar = await measureBar(page, "nav[data-swap-keep]");
        expect(bar.text.length, "the bar's links were measured").toBeGreaterThan(0);
        expect(bar.marks.length, "the toggle's parts were measured").toBeGreaterThan(0);
        for (const t of bar.text) expect(t.ratio, `bar link ${t.what}`).toBeGreaterThanOrEqual(4.5);
        for (const m of bar.marks) expect(m.ratio, `bar mark ${m.what}`).toBeGreaterThanOrEqual(3);

        // The skip link, the first Tab, shows over the bar's corner: its ring is
        // drawn on the bar.
        await page.keyboard.press("Tab");
        const skip = page.getByRole("link", { name: "Skip to main content" });
        await expect(skip).toBeFocused();
        const skipRing = await skip.evaluate((el) => getComputedStyle(el).outlineColor);
        expect(
          (await measureBar(page, "nav[data-swap-keep]", skipRing)).ring,
          "the skip link's ring on the bar",
        ).toBeGreaterThanOrEqual(3);

        // The focus ring, drawn by the keyboard on a tab in the bar.
        const about = page
          .getByRole("navigation")
          .first()
          .getByRole("link", { name: "About", exact: true });
        for (let i = 0; i < 10; i++) {
          await page.keyboard.press("Tab");
          if (await about.evaluate((el) => el === document.activeElement)) break;
        }
        await expect(about).toBeFocused();
        const ring = await about.evaluate((el) => {
          const cs = getComputedStyle(el);
          return {
            style: cs.outlineStyle,
            width: parseFloat(cs.outlineWidth),
            color: cs.outlineColor,
          };
        });
        expect(ring.style).not.toBe("none");
        expect(ring.width).toBeGreaterThan(0);
        const ringRatio = (await measureBar(page, "nav[data-swap-keep]", ring.color)).ring;
        expect(ringRatio, "the focus ring on the bar").toBeGreaterThanOrEqual(3);

        // The phone menu is the bar's ground too.
        await page.setViewportSize({ width: 390, height: 844 });
        await page.getByRole("button", { name: "Open menu" }).click();
        const menu = await measureBar(page, "#nav-menu");
        expect(menu.text.length).toBeGreaterThan(0);
        expect(menu.marks.length).toBeGreaterThan(0);
        for (const t of menu.text)
          expect(t.ratio, `menu link ${t.what}`).toBeGreaterThanOrEqual(4.5);
        for (const m of menu.marks)
          expect(m.ratio, `menu mark ${m.what}`).toBeGreaterThanOrEqual(3);
      },
    );
  }
});

// The tabs and the wordmark are set in capitals with `text-transform`, and
// Chromium's own accessibility tree applies the transform to a name taken
// from the text: without their `aria-label`s the links read "ABOUT",
// "PRODUCING", "CONTACT" (#106, measured on #105). Playwright's `getByRole`
// and `ariaSnapshot` compute names from the DOM and ignore the transform, so
// the names are read from Chrome's tree, through CDP.
test(
  "in Chrome's own accessibility tree the nav names keep her case, in the bar and the menu",
  { tag: "@smoke" },
  async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "reads Chromium's accessibility tree through CDP");
    const cdp = await page.context().newCDPSession(page);
    const linkNames = async () => {
      const { nodes } = (await cdp.send("Accessibility.getFullAXTree")) as {
        nodes: { role?: { value: string }; name?: { value: string } }[];
      };
      return nodes.filter((n) => n.role?.value === "link").map((n) => n.name?.value ?? "");
    };
    const expectHerCase = (names: string[], where: string) => {
      for (const [, name] of PAGES) {
        expect(names, `${where}: ${name}`).toContain(name);
        expect(names, `${where}: ${name} in capitals`).not.toContain(name.toUpperCase());
      }
    };

    await open(page, "/contact", "night", 1280);
    const bar = await linkNames();
    expectHerCase(bar, "the bar at 1280");
    expect(bar).toContain("Julia Johnson, home");

    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
    expectHerCase(await linkNames(), "the menu at 390");
  },
);
