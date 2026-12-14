import { expect, test, type Page } from "@playwright/test";
import {
  HYDRATED,
  HYDRATION_TIMEOUT,
  asReturningVisitor,
  isPlaceholderRepo,
} from "../smoke/routes";

// Her type spec (email of 2026-12-03), measured in the browser: each role's
// face, weight, size, leading, tracking and case at 390 and 1280, every size
// on its line at 834, her title rule on real titles, no title broken mid-word
// or off the screen at 360 and 390 (and at 320 with a 24px reader default),
// the card gradient, and Chrome's accessible names. Computed sizes are design
// values, so this is scaffold tier: a human's change to the spec wins over
// these numbers.

async function open(page: Page, path: string, width: number) {
  test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
  await page.setViewportSize({ width, height: 900 });
  await asReturningVisitor(page);
  await page.goto(path);
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
  await page.evaluate(() => document.fonts.ready);
}

type Style = {
  family: string;
  weight: string;
  size: number;
  leading: number;
  tracking: number;
  transform: string;
};
async function style(page: Page, selector: string): Promise<Style> {
  return page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const s = getComputedStyle(el);
      const size = parseFloat(s.fontSize);
      return {
        family: s.fontFamily.split(",")[0].replace(/"/g, "").trim(),
        weight: s.fontWeight,
        size,
        // Unitless in the spec: leading and tracking as multiples of the size.
        leading: Math.round((parseFloat(s.lineHeight) / size) * 1000) / 1000,
        tracking:
          s.letterSpacing === "normal"
            ? 0
            : Math.round((parseFloat(s.letterSpacing) / size) * 1000) / 1000,
        transform: s.textTransform,
      };
    });
}

// [min at 390, max at 1280] for each fluid step.
type Role = {
  family: string;
  weight: string;
  size: [number, number];
  leading: number;
  tracking: number;
  caps: boolean;
};
const ROLES = {
  logo: {
    family: "JJ Display",
    weight: "800",
    size: [24, 28],
    leading: 1,
    tracking: -0.01,
    caps: true,
  },
  display: {
    family: "JJ Display",
    weight: "800",
    size: [48, 64],
    leading: 0.95,
    tracking: -0.01,
    caps: true,
  },
  banner: {
    family: "Space Grotesk",
    weight: "600",
    size: [28, 34],
    leading: 1.2,
    tracking: -0.01,
    caps: false,
  },
  body: {
    family: "Plus Jakarta Sans",
    weight: "400",
    size: [16, 17],
    leading: 1.6,
    tracking: 0,
    caps: false,
  },
  // In capitals since #105 (Julia, 12-08: "lets do all capa"), +0.06em.
  nav: {
    family: "Plus Jakarta Sans",
    weight: "500",
    size: [14, 15],
    leading: 1.2,
    tracking: 0.06,
    caps: true,
  },
  // A title on a card or a Previous / Next link, and a short section header.
  displayCard: {
    family: "JJ Display",
    weight: "800",
    size: [28, 36],
    leading: 0.95,
    tracking: -0.01,
    caps: true,
  },
  kicker: {
    family: "Plus Jakarta Sans",
    weight: "500",
    size: [11, 12],
    leading: 1.2,
    tracking: 0.08,
    caps: true,
  },
} satisfies Record<string, Role>;

function expectRole(actual: Style, role: Role, width: 390 | 1280, what: string) {
  expect(actual.family, what).toBe(role.family);
  expect(actual.weight, what).toBe(role.weight);
  expect(actual.size, what).toBeCloseTo(role.size[width === 390 ? 0 : 1], 0);
  expect(actual.leading, what).toBeCloseTo(role.leading, 2);
  expect(actual.tracking, what).toBeCloseTo(role.tracking, 3);
  expect(actual.transform, what).toBe(role.caps ? "uppercase" : "none");
}

const WORDMARK = "nav [data-wordmark]";
const CARD_TITLE = (name: string) => `main li h3 > span[data-case-name]:text-is("${name}")`;

for (const width of [390, 1280] as const) {
  test.describe(`at ${width}`, () => {
    test("home: the logo and body", async ({ page }) => {
      await open(page, "/", width);
      expectRole(await style(page, WORDMARK), ROLES.logo, width, "logo");
      expectRole(await style(page, "body"), ROLES.body, width, "body");
      if (width === 1280) {
        expectRole(await style(page, 'nav a[href="/about"]'), ROLES.nav, width, "nav link");
      }
    });

    test("/about: hero headers in the display face, labels as kickers", async ({ page }) => {
      await open(page, "/about", width);
      expectRole(await style(page, WORDMARK), ROLES.logo, width, "logo");
      // The display step, or 14.4% of the column where that is smaller (a word
      // never outgrows it): at 390 with a 15px scrollbar the column is 335px.
      const column = await page
        .locator(".headlines")
        .evaluate((el) => (el.parentElement as HTMLElement).clientWidth);
      const step = ROLES.display.size[width === 390 ? 0 : 1];
      const headlines = await style(page, ".headlines");
      // Every property of the role but the size, then the size on its own.
      expectRole({ ...headlines, size: step }, ROLES.display, width, "headlines");
      expect(headlines.size).toBeCloseTo(Math.min(step, 0.144 * column), 0);
      expectRole(await style(page, "main h2 button > span"), ROLES.kicker, width, "section label");
      await page.locator("main h2 button").first().click();
      expectRole(
        await style(page, "main [role=region] p, main [role=region] li"),
        ROLES.body,
        width,
        "panel",
      );
    });

    test("/producing: kicker, banner, and every card title in the display face", async ({
      page,
    }) => {
      await open(page, "/producing", width);
      expectRole(await style(page, "main h2"), ROLES.kicker, width, "eyebrow");
      expectRole(await style(page, "main h2 + div p"), ROLES.banner, width, "positioning banner");
      // 25 characters and 11: one face (her 12-03 20-character rule is
      // retired, Julia 2026-12-08).
      expectRole(
        await style(page, CARD_TITLE("NBA 2K Global Mass Reveal")),
        ROLES.displayCard,
        width,
        "long title",
      );
      expectRole(
        await style(page, CARD_TITLE("NBA 2K Mart")),
        ROLES.displayCard,
        width,
        "short title",
      );
      expectRole(await style(page, "main li h3 > span.type-kicker"), ROLES.kicker, width, "role");
    });

    test("a case study: a short title is a display page title", async ({ page }) => {
      await open(page, "/producing/borderlands", width);
      // The display step, or 13.72% of the title's column where that is
      // smaller: at 390 with a 15px scrollbar the column is 335px, not 350.
      const title = "main h1 > span[data-case-name]";
      const column = await page
        .locator("main h1")
        .evaluate(
          (el) =>
            (el.parentElement as HTMLElement).getBoundingClientRect().width -
            parseFloat(getComputedStyle(el.parentElement as HTMLElement).paddingLeft) -
            parseFloat(getComputedStyle(el.parentElement as HTMLElement).paddingRight),
        );
      const step = ROLES.display.size[width === 390 ? 0 : 1];
      const h1 = await style(page, title);
      expectRole({ ...h1, size: step }, ROLES.display, width, "h1");
      expect(h1.size).toBeCloseTo(Math.min(step, 0.1372 * column), 0);
      expectRole(await style(page, "main h1 > span.type-kicker"), ROLES.kicker, width, "h1 role");
    });

    test("a case study: a long title and its headers are in the display face", async ({ page }) => {
      await open(page, "/producing/mass-reveal-stream", width);
      const h1 = await style(page, "main h1 > span[data-case-name]");
      const column = await page.locator("main h1").evaluate((el) => {
        const box = el.parentElement as HTMLElement;
        const s = getComputedStyle(box);
        return box.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
      });
      const step = ROLES.display.size[width === 390 ? 0 : 1];
      expectRole({ ...h1, size: step }, ROLES.display, width, "h1");
      expect(h1.size).toBeCloseTo(Math.min(step, 0.1372 * column), 0);
      // A section header that names something: the display face at the card
      // step. Found by its place (the Credits section's header), not its
      // words: her CMS copy changed under this spec once already, and a
      // missing header timed it out rather than failing it.
      expectRole(
        await style(page, 'main [data-slice-type="credits"] h2'),
        ROLES.displayCard,
        width,
        "section header",
      );
      expectRole(await style(page, "main dt"), ROLES.kicker, width, "credit role");
    });

    // Julia, 2026-12-10: House of 2K's "broadcast commercial etc" line read
    // in a different face from the same kind of line on WWE and 2K Mart. A
    // grid's sentence heading now sets as a title block's text does; the two
    // are compared, not pinned, so a change to that one role moves both.
    test("a case study: a grid's sentence heading sets like a title block's text", async ({
      page,
    }) => {
      await open(page, "/producing/ho2k", width);
      const grid = await style(
        page,
        'main h2:text-is("Broadcast commercial spots, Event content, & Talent led BTS")',
      );
      await open(page, "/producing/wwe-2k", width);
      const text = await style(
        page,
        'main [data-slice-type="title_block"] p:has-text("Broadcast commercial spots")',
      );
      expect({ family: grid.family, weight: grid.weight, size: grid.size }).toEqual({
        family: text.family,
        weight: text.weight,
        size: text.size,
      });
    });

    test("contact: the page title and body", async ({ page }) => {
      await open(page, "/contact", width);
      expectRole(await style(page, "main h1"), ROLES.display, width, "h1");
      expectRole(await style(page, "main h1 + p"), ROLES.body, width, "intro");
    });
  });
}

// Between the two ends each step is fluid, not a jump: at 834 every step sits
// on the straight line from its 390 size to its 1280 size. Without this, a
// step written as its maximum alone (capped only by its column) passes at
// both ends (#78 review, M2).
test("at 834: every fluid step sits on its line between 390 and 1280", async ({ page }) => {
  const width = 834;
  const at = (r: Role) => r.size[0] + ((r.size[1] - r.size[0]) * (width - 390)) / (1280 - 390);
  await open(page, "/producing/borderlands", width);
  // The content box, as `cqi` reads it.
  const column = await page.locator("main h1").evaluate((el) => {
    const box = el.parentElement as HTMLElement;
    const s = getComputedStyle(box);
    return box.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
  });
  expect((await style(page, WORDMARK)).size, "logo").toBeCloseTo(at(ROLES.logo), 0);
  expect((await style(page, "body")).size, "body").toBeCloseTo(at(ROLES.body), 0);
  expect((await style(page, "main h1 > span[data-case-name]")).size, "display").toBeCloseTo(
    Math.min(at(ROLES.display), 0.1372 * column),
    0,
  );
  expect((await style(page, "main h1 > span.type-kicker")).size, "kicker").toBeCloseTo(
    at(ROLES.kicker),
    0,
  );
  await open(page, "/producing", width);
  expect((await style(page, "main h2 + div p")).size, "banner").toBeCloseTo(at(ROLES.banner), 0);
  expect(
    (await style(page, CARD_TITLE("NBA 2K Global Mass Reveal"))).size,
    "long card title",
  ).toBeCloseTo(at(ROLES.displayCard), 0);
  expect((await style(page, CARD_TITLE("NBA 2K Mart"))).size, "short card title").toBeCloseTo(
    at(ROLES.displayCard),
    0,
  );
  expect((await style(page, 'nav a[href="/about"]')).size, "nav").toBeCloseTo(at(ROLES.nav), 0);
});

// Her handoff note 1: titles scale down on a phone with no mid-word breaks.
// Every word of every title is measured on its own: it must sit on one line
// and inside the viewport.
const TITLE_PAGES = [
  "/about",
  "/producing",
  "/contact",
  "/producing/borderlands",
  "/producing/amazon-mgm-studios",
  "/producing/nba-2k-mart",
  "/producing/mass-reveal-stream",
  "/producing/adidab",
  "/producing/wwe-2k",
];
// A reader who sets a 24px default (WCAG 1.4.4 and 1.4.10): every step is in
// rem, so only the column caps keep "BORDERLANDS 4" on the screen at 320
// (#78 review, the accessibility lens): on a grid card (/producing), as a
// page title (borderlands), and as a Next link (nba-2k-mart, whose Next is
// Borderlands 4).
const TITLE_CASES = [
  ...[360, 390].flatMap((width) => TITLE_PAGES.map((path) => ({ path, width, font: 16 }))),
  ...["/producing", "/producing/borderlands", "/producing/nba-2k-mart"].map((path) => ({
    path,
    width: 320,
    font: 24,
  })),
];
for (const { path, width, font } of TITLE_CASES) {
  test(`${path} at ${width}, ${font}px default: no title breaks mid-word or runs off the screen`, async ({
    page,
  }) => {
    if (font !== 16) {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Page.enable");
      await cdp.send("Page.setFontSizes", { fontSizes: { standard: font } });
    }
    await open(page, path, width);
    // This page's Next must be the long display title the case exists for.
    if (path === "/producing/nba-2k-mart")
      await expect(page.getByTestId("case-next")).toContainText("Borderlands 4");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
      "the page scrolls sideways",
    ).toBeLessThanOrEqual(0);
    const bad = await page.evaluate(() => {
      const out: string[] = [];
      const titles = document.querySelectorAll(
        "nav [data-wordmark], main h1:not(.sr-only), .headlines p, [data-case-name], main h2.type-display-card",
      );
      // The wordmark is on every page, so count the page's own titles.
      if (titles.length === document.querySelectorAll("nav [data-wordmark]").length)
        out.push("no title found in the page");
      for (const el of titles) {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          const text = n.textContent ?? "";
          for (const m of text.matchAll(/\S+/g)) {
            const r = document.createRange();
            r.setStart(n, m.index);
            r.setEnd(n, m.index + m[0].length);
            const rects = [...r.getClientRects()].filter((q) => q.width > 0);
            const lines = new Set(rects.map((q) => Math.round(q.top)));
            const right = Math.max(...rects.map((q) => q.right));
            // The title's column: its own box if it is a block in normal
            // flow, else its parent's content box. A span is inline-block
            // site-wide, and a flex item (TitleBlock's centred h2) grows to
            // its widest word, so its own box would hide a spill.
            const parent = el.parentElement!;
            const box =
              getComputedStyle(el).display === "block" &&
              !getComputedStyle(parent).display.includes("flex")
                ? el
                : parent;
            const column =
              box.getBoundingClientRect().right - parseFloat(getComputedStyle(box).paddingRight);
            if (lines.size > 1) out.push(`"${m[0]}" breaks over ${lines.size} lines`);
            if (right > Math.min(column, document.documentElement.clientWidth) + 0.5)
              out.push(`"${m[0]}" runs to ${right.toFixed(1)}px, past ${column.toFixed(1)}px`);
          }
        }
      }
      return out;
    });
    expect(bad).toEqual([]);
  });
}

// Her handoff note 4: every project card darkens from the bottom, over the
// whole frame.
for (const width of [390, 1280]) {
  test(`/producing at ${width}: each card's frame carries her bottom gradient`, async ({
    page,
  }) => {
    await open(page, "/producing", width);
    const cards = await page.evaluate(() =>
      [...document.querySelectorAll("main li a[href^='/producing/']")].map((a) => {
        const shade = a.querySelector<HTMLElement>("[data-card-shade]");
        const frame = a.querySelector("img")?.parentElement;
        if (!shade || !frame) return { ok: false, image: "", cover: false };
        const s = shade.getBoundingClientRect();
        const f = frame.getBoundingClientRect();
        return {
          ok: true,
          image: getComputedStyle(shade).backgroundImage,
          cover:
            Math.abs(s.left - f.left) < 1 &&
            Math.abs(s.right - f.right) < 1 &&
            Math.abs(s.top - f.top) < 1 &&
            Math.abs(s.bottom - f.bottom) < 1,
        };
      }),
    );
    expect(cards.length).toBeGreaterThan(2);
    for (const c of cards) {
      expect(c.ok).toBe(true);
      // The same ramp either way round: the production build's minifier
      // rewrites "to top, 0.8, 0 at 60%" as "0 at 40%, 0.8" (dev keeps hers).
      expect([
        "linear-gradient(to top, rgba(0, 0, 0, 0.8), rgba(0, 0, 0, 0) 60%)",
        "linear-gradient(rgba(0, 0, 0, 0) 40%, rgba(0, 0, 0, 0.8))",
      ]).toContain(c.image);
      expect(c.cover).toBe(true);
    }
  });
}

// The display face and the kickers are capitals by text-transform, and
// Chrome's accessibility tree applies it to a name from content (#36). The
// titles and the logo are named in her own case, so a screen reader gets her
// words as written. Playwright's own name computation ignores the transform,
// so the names come from CDP.
test("names in Chrome keep her case: the logo, a case-study title, Previous and Next", async ({
  page,
}) => {
  await open(page, "/producing/borderlands", 1280);
  const cdp = await page.context().newCDPSession(page);
  const tree = (await cdp.send("Accessibility.getFullAXTree")) as {
    nodes: { role?: { value: string }; name?: { value: string } }[];
  };
  const { nodes } = tree;
  const named = (role: string) =>
    nodes.filter((n) => n.role?.value === role).map((n) => n.name?.value ?? "");
  expect(named("link")).toContain("Julia Johnson, home");
  expect(named("heading")).toContain("Borderlands 4 - Live Action Campaign & Photography Campaign");
  const links = named("link");
  expect(links.some((n) => n.startsWith("Previous: ") && n !== n.toUpperCase())).toBe(true);
  expect(links.some((n) => n.startsWith("Next: ") && n !== n.toUpperCase())).toBe(true);
  for (const n of [...links, ...named("heading")]) {
    expect(n, "a name in transformed capitals").not.toMatch(/^[^a-z]*[A-Z]{4}[^a-z]*$/);
  }
  // The grid: each card's link and heading are named by her title as
  // written, not in capitals (#78 review: the headings read in capitals).
  await open(page, "/producing", 1280);
  const grid = (await cdp.send("Accessibility.getFullAXTree")) as typeof tree;
  const cards = grid.nodes
    .filter((n) => n.role?.value === "link" || n.role?.value === "heading")
    .map((n) => n.name?.value ?? "");
  // Her titles as written: textContent keeps the visually hidden dash and
  // ignores the transform (CaseTitle.test.ts). Each is the name of its link
  // and of its heading, so a long title's role cannot read in capitals either.
  // (The link would also take its name from the labelled heading inside it,
  // so this guards the heading's label; the link's is belt and braces.)
  const titles = await page
    .locator("main li h3")
    .evaluateAll((hs) => hs.map((h) => (h.textContent ?? "").replace(/\s+/g, " ").trim()));
  expect(titles.length).toBeGreaterThan(0);
  for (const t of titles) {
    expect(
      cards.filter((n) => n === t),
      t,
    ).toHaveLength(2);
  }
});
