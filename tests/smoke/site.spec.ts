import { INTRO_ATTR } from "../../src/lib/intro/first-visit-script.js";
import { expect, test } from "@playwright/test";
import { axe } from "../interaction/axe";
import { over, ratio, rgbaIn, type Rgba } from "../interaction/contrast";
import {
  HYDRATED,
  HYDRATION_TIMEOUT,
  isPlaceholderRepo,
  smokeRoutes,
  asReturningVisitor,
  faceOf,
} from "./routes";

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

// The JJ mark signs the footer, linking home, and the favicon set the head
// names is really served. Since 2026-12-07 the mark is "JJ" in her display
// face (the operator: "fix the logo, it's still the old JJ"): the old traced
// monogram, or the right letters in a fallback font, is the bug he reported.
test(
  "the footer's JJ mark links home, set in the display face",
  { tag: "@smoke" },
  async ({ page }) => {
    await page.goto("/privacy");
    // The name starts with the visible "JJ" (WCAG 2.5.3, label in name), so a
    // speech user's "click JJ" reaches it.
    const home = page
      .getByRole("contentinfo")
      .getByRole("link", { name: /^JJ, Julia Johnson, home$/ });
    await expect(home).toHaveAttribute("href", "/");
    const mark = home.locator("[data-jj-mark]");
    await expect(mark).toBeVisible();
    await expect(mark).toHaveText("JJ");
    expect(await faceOf(mark)).toEqual({ family: "JJ Display", loaded: true });
  },
);

test(
  "every icon the head names is served as an image",
  { tag: "@smoke" },
  async ({ page, request }) => {
    await page.goto("/privacy");
    const hrefs = await page
      .locator("head link[rel~='icon'], head link[rel='apple-touch-icon']")
      .evaluateAll((links) => links.map((l) => (l as HTMLLinkElement).href));
    expect(hrefs.length, "the head links an icon").toBeGreaterThan(0);
    const manifestHref = await page.locator("head link[rel='manifest']").getAttribute("href");
    expect(manifestHref, "a web app manifest is linked").toBeTruthy();
    const manifest = await (await request.get(manifestHref!)).json();
    // /favicon.ico too: feed readers and crawlers ask for it without reading
    // the head. This proves the site ships one; it cannot tell a JJ icon from
    // any other, so it would not have caught Netlify's stray icon (round 1).
    const all = [...hrefs, ...manifest.icons.map((i: { src: string }) => i.src), "/favicon.ico"];
    for (const href of all) {
      const res = await request.get(href);
      expect(res.status(), href).toBe(200);
      expect(res.headers()["content-type"], href).toMatch(/^image\//);
    }
  },
);

test.describe("with her content", () => {
  test.skip(isPlaceholderRepo, "needs the Prismic repository wired");

  test("the nav reaches all three pages", { tag: "@smoke" }, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await asReturningVisitor(page);
    await page.goto("/");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    const nav = page.getByRole("navigation").first();
    for (const [name, path] of [
      ["About", "/about"],
      ["Producing", "/producing"],
      // Contact took Email's place (design pass, ask 7); the mailto moved to
      // the contact page as a secondary link.
      ["Contact", "/contact"],
    ]) {
      await nav.getByRole("link", { name, exact: true }).click();
      await expect(page).toHaveURL(path);
      await expect(page.getByRole("main")).not.toBeEmpty();
    }
    await expect(page.getByRole("main").getByRole("link", { name: /@/ }).first()).toHaveAttribute(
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

  test("a case study links back to Producing", { tag: "@smoke" }, async ({ page }) => {
    await page.goto("/producing");
    const first = page.getByRole("main").getByRole("listitem").getByRole("link").first();
    await first.click();
    await expect(page).toHaveURL(/^.*\/producing\/[\w-]+$/);
    const back = page.getByRole("main").getByRole("link", { name: "Producing", exact: true });
    await expect(back).toHaveAttribute("href", "/producing");
    const all = page
      .getByRole("navigation", { name: "More case studies" })
      .getByRole("link", { name: "All case studies" });
    await expect(all).toHaveAttribute("href", "/producing");
    await back.click();
    await expect(page).toHaveURL("/producing");
  });

  // The shared a11y gate (`pnpm test:a11y`) opens every route in a fresh
  // browser, so on "/" it audits the first-visit intro, with the page hidden
  // under it. Home itself, as a returning visitor sees it, is audited here
  // (reddoorla/julia-johnson#51 review, round 4).
  test("home, as a returning visitor sees it, passes axe", { tag: "@smoke" }, async ({ page }) => {
    await asReturningVisitor(page);
    await page.goto("/");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    // Positive evidence the page itself is what gets audited: no intro on it.
    await expect(page.locator("html")).not.toHaveAttribute(INTRO_ATTR, /.*/);
    const { violations } = await axe(page)
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(" | ")}`)).toEqual([]);
  });

  test("the mobile menu passes axe when open", { tag: "@smoke" }, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await asReturningVisitor(page);
    await page.goto("/");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    await page.getByRole("button", { name: /open menu/i }).click();
    await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
    const { violations, incomplete } = await axe(page).include('[role="dialog"]').analyze();
    // axe files a link that sits 1:1 on its ground under the overlay as
    // "incomplete" rather than a violation, so the contrast rule reads both.
    const failed = [...violations, ...incomplete.filter((v) => v.id === "color-contrast")];
    expect(failed.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(" | ")}`)).toEqual([]);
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

// Nairobi's page is parked (2026-12-08, $lib/parked-pages): Prismic still
// publishes it, so only the code keeps it off her site. Its address answers a
// permanent redirect home, and the nav no longer offers it.
test(
  "the parked /nairobi redirects home and is not in the nav",
  { tag: "@smoke" },
  async ({ page, request }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    const res = await request.get("/nairobi", { maxRedirects: 0 });
    expect(res.status()).toBe(301);
    expect(new URL(res.headers()["location"], "http://x").pathname).toBe("/");
    await page.setViewportSize({ width: 1280, height: 900 });
    await asReturningVisitor(page);
    await page.goto("/nairobi");
    await expect(page).toHaveURL("/");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    // A pass needs the nav seen first: an absent nav would show no Nairobi too.
    const nav = page.getByRole("navigation").first();
    await expect(nav.getByRole("link", { name: "About", exact: true })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Nairobi" })).toHaveCount(0);
    await expect(nav.locator('a[href="/nairobi"]')).toHaveCount(0);
  },
);

// The photo viewer is a dialog the page-level axe audit never opens, so it is
// audited open here: its counter and controls must read on the panel's ground.
test("the open photo viewer passes axe", { tag: "@smoke" }, async ({ page }) => {
  test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
  await page.goto("/producing/amazon-mgm-studios");
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
  await page
    .getByRole("button", { name: /^Open larger:/ })
    .first()
    .click();
  const viewer = page.getByRole("dialog", { name: "Photo viewer" });
  await expect(viewer.getByText(/^1 \/ \d+$/)).toBeVisible();
  const { violations, incomplete } = await axe(page).include("dialog[open]").analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(" | ")}`)).toEqual([]);
  // A pass needs a measurement: text whose ground axe could not find lands in
  // `incomplete`, not `violations`, and the line above would pass it unread.
  // That is how a 2.16:1 counter passed while the dialog sat at z auto.
  const unmeasured = incomplete.filter((r) => r.id === "color-contrast");
  expect(unmeasured.flatMap((r) => r.nodes.map((n) => n.html))).toEqual([]);
});

// About's sections open on click, and the page-level axe audit loads the page
// with every one closed, so the text inside them (the muted detail lines under
// Education among it) is audited open here.
test("/about passes axe with every section open", { tag: "@smoke" }, async ({ page }) => {
  test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
  await page.goto("/about");
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
  const triggers = page.locator("main button[aria-expanded]");
  await expect(triggers.first()).toBeVisible();
  for (const trigger of await triggers.all()) {
    await trigger.click();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
  }
  const { violations, incomplete } = await axe(page).include("main").analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(" | ")}`)).toEqual([]);
  const unmeasured = incomplete.filter((r) => r.id === "color-contrast");
  expect(unmeasured.flatMap((r) => r.nodes.map((n) => n.html))).toEqual([]);
});

const WHITE: Rgba = [255, 255, 255, 1];

// R12 / WCAG 2.4.7: the keyboard ring must show on every ground the site
// paints (the page and the nav on ground, the black footer, the surface band).
// The ring is drawn outside the element, so it is measured against the ground
// there: what is painted under it, translucent layers composited.
// Run WITHOUT reduced motion: the shared harness forces "reduce", and under it
// the ring computed bone where most visitors got charcoal-on-charcoal (the
// palette's names before the brand sheet).
test.describe("focus rings, as most visitors see them", () => {
  test.use({ contextOptions: { reducedMotion: "no-preference" } });
  for (const [path, firstVisit] of [
    ["/", true],
    ["/", false],
    ["/about", false],
    ["/producing/amazon-mgm-studios", false],
    ["/producing/adidab", false],
  ] as const) {
    const label =
      path === "/" ? (firstVisit ? "/ (first visit, the intro)" : "/ (returning)") : path;
    test(`${label}: every focus ring contrasts with its ground`, async ({ page }) => {
      test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
      await page.setViewportSize({ width: 390, height: 844 });
      if (!firstVisit) await asReturningVisitor(page);
      await page.goto(path);
      await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
      // On a first visit, measure the intro's own controls (Play, ✕) once its
      // lightbox is up.
      if (firstVisit)
        await expect(page.getByRole("dialog")).toBeVisible({ timeout: HYDRATION_TIMEOUT });
      const faint: string[] = [];
      let measured = 0;
      for (let i = 0; i < 60; i++) {
        await page.keyboard.press("Tab");
        const r = await page.evaluate(async () => {
          const el = document.activeElement as HTMLElement | null;
          if (!el || el === document.body) return null;
          // `transition-colors` covers outline-color, so a ring read at once is
          // still the colour it starts from, not the one it settles on.
          const moving = el.getAnimations().filter((a) => a instanceof CSSTransition);
          await Promise.allSettled(moving.map((a) => a.finished));
          // Tabbing on from a <video> moves focus into the browser's own
          // shadow-DOM controls, which draw their own ring; the host then no
          // longer matches :focus, and there is nothing of ours to measure.
          if (el.tagName === "VIDEO" && !el.matches(":focus")) return { name: "", skip: true };
          const cs = getComputedStyle(el);
          if (cs.outlineStyle === "none" || parseFloat(cs.outlineWidth) === 0) {
            return { name: `no ring: ${el.outerHTML.slice(0, 80)}` };
          }
          // A ring pulled inside the element lands on its own content (a
          // YouTube thumbnail, review round 2), which no ground measures.
          if (parseFloat(cs.outlineOffset) < 0) {
            return { name: `inset ring: ${el.outerHTML.slice(0, 80)}` };
          }
          // The ground is what is painted where the ring lands: 3px outside the
          // element's left edge, so a fixed or overlaid control (the skip link
          // over the nav) is measured against what is really behind it.
          const box = el.getBoundingClientRect();
          const x = Math.max(0, box.left - 3);
          const y = Math.min(innerHeight - 1, Math.max(0, box.top + box.height / 2));
          // The topmost element painted at that point, ancestors included.
          const under =
            document.elementsFromPoint(x, y).find((n) => n !== el && !el.contains(n)) ??
            el.parentElement;
          const grounds: string[] = [];
          for (let p: Element | null = under ?? null; p; p = p.parentElement)
            grounds.push(getComputedStyle(p).backgroundColor);
          return { name: el.outerHTML.slice(0, 80), ring: cs.outlineColor, grounds };
        });
        // The intro opens with focus on Play, its last control, so the first Tab
        // leaves the page and the next one starts at the ✕. Stopping at that
        // first exit would measure nothing.
        if (!r && firstVisit && !measured) continue;
        if (!r) break;
        if (r.skip) continue;
        measured++;
        // No ring of ours to see (none drawn, or drawn inside the element).
        if (!r.ring) {
          faint.push(r.name);
          continue;
        }
        const [ring, ...layers] = await rgbaIn(page.locator("html"), [r.ring, ...r.grounds]);
        const ground = layers.reverse().reduce((under, top) => over(top, under), WHITE);
        const seen = ratio(over(ring, ground), ground);
        if (seen < 3) faint.push(`${seen.toFixed(2)} ${r.name}`);
      }
      expect(faint).toEqual([]);
      expect(measured, "focus rings measured").toBeGreaterThan(1);
    });
  }
});
