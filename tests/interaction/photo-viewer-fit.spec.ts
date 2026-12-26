import { expect, test, type Locator, type Page } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "../smoke/routes";
import { withDefaultFontSize } from "./font-size";

// The photo viewer's Previous/Next must be in view without the visitor
// scrolling. Review round 2 of #3 measured them at y=800 on a 1440×900 screen,
// below the old white Modal panel (at most 90vh). The viewer is now a
// full-screen <dialog> (PhotoViewer.svelte, #10); with no scrolling panel
// inside it, the loop below finds the dialog itself and measures its overflow.
// Geometry, so this is scaffold tier: jsdom performs no layout.

for (const size of [
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
  { width: 320, height: 568 },
]) {
  // Amazon's photos are all landscape; nba-2k-mart opens on a portrait. On a
  // desktop screen a portrait's height is what the viewer's cap bounds (a
  // missing cap fails nba-2k-mart at 1440 and 1280, and no amazon case).
  for (const path of ["/producing/amazon-mgm-studios", "/producing/nba-2k-mart"]) {
    test(`${path} at ${size.width}×${size.height}: the viewer's arrows are in view unscrolled`, async ({
      page,
    }) => {
      test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
      await page.setViewportSize(size);
      await page.goto(path);
      await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
      const opener = page.getByRole("button", { name: /^Open larger:/ }).first();
      const viewer = page.getByRole("dialog", { name: "Photo viewer" });
      await expect(async () => {
        await opener.click();
        await expect(viewer).toBeVisible({ timeout: 1000 });
      }).toPass({ timeout: 20000 });
      const img = viewer.locator("figure img");
      await expect(img).toBeVisible();
      // A broken image is also `complete`, and collapses so that anything
      // fits: require real pixels, so a pass means the cap was exercised.
      await expect
        .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
        .toBe(true);
      // nba-2k-mart is here for its portrait: if the gallery is reordered, say so.
      if (path === "/producing/nba-2k-mart")
        expect(
          await img.evaluate((el: HTMLImageElement) => el.naturalHeight > el.naturalWidth),
        ).toBe(true);
      const fit = await viewer.evaluate((dialog) => {
        const next = dialog.querySelector('[aria-label="Next photo"]')!.getBoundingClientRect();
        // The nearest overflow-y:auto ancestor of the arrows: the <dialog> itself.
        let panel = dialog.querySelector('[aria-label="Next photo"]')!.parentElement!;
        while (panel !== dialog && getComputedStyle(panel).overflowY !== "auto")
          panel = panel.parentElement!;
        const box = panel.getBoundingClientRect();
        return {
          nextBottom: next.bottom,
          panelBottom: box.bottom,
          overflow: panel.scrollHeight - panel.clientHeight,
          viewport: innerHeight,
        };
      });
      expect(fit.overflow, JSON.stringify(fit)).toBeLessThanOrEqual(1);
      expect(fit.nextBottom, JSON.stringify(fit)).toBeLessThanOrEqual(fit.panelBottom);
      expect(fit.nextBottom, JSON.stringify(fit)).toBeLessThanOrEqual(fit.viewport);
    });
  }
}

// 400% zoom on a 1280×800 screen is a 320×200 viewport. Sharing 200px between
// the bar, the photo and a caption left the photo 35×52px (review round 1 of
// #10); on a short screen the photo takes the full height and the viewer
// scrolls to the rest.
test("/producing/nba-2k-mart at 320×200 (400% zoom): the photo keeps the screen's height", async ({
  page,
}) => {
  test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
  await page.setViewportSize({ width: 320, height: 200 });
  // Its first photo is a portrait, so the screen's height is what bounds it.
  await page.goto("/producing/nba-2k-mart");
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
  const opener = page.getByRole("button", { name: /^Open larger:/ }).first();
  const viewer = page.getByRole("dialog", { name: "Photo viewer" });
  await expect(async () => {
    await opener.click();
    await expect(viewer).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 20000 });
  const img = viewer.locator("figure img");
  await expect
    .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
    .toBe(true);
  expect(await img.evaluate((el: HTMLImageElement) => el.naturalHeight > el.naturalWidth)).toBe(
    true,
  );
  const h = await img.evaluate((el) => el.getBoundingClientRect().height);
  expect(h).toBeGreaterThanOrEqual(200 * 0.9);
});

// A landscape phone opened the viewer scrolled 120px down, with the ✕ and the
// photo's top off screen (review round 2 of #10); round 3 then left Next and
// the photo's foot off screen; round 4 found a tap on the band over the
// photo's top closed the viewer, and a wheel turn scrolled the ✕ away.
for (const viewport of [
  { width: 667, height: 375 },
  { width: 844, height: 390 },
  { width: 320, height: 200 },
]) {
  const { width: w, height: h } = viewport;
  test.describe(`on a short screen, ${w}×${h}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });
    test("/producing/amazon-mgm-studios: the viewer opens at its top, every control and the whole photo in view", async ({
      page,
    }) => {
      test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
      await page.goto("/producing/amazon-mgm-studios");
      await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
      const opener = page.getByRole("button", { name: /^Open larger:/ }).nth(2);
      const viewer = page.getByRole("dialog", { name: "Photo viewer" });
      await expect(async () => {
        await opener.click();
        await expect(viewer).toBeVisible({ timeout: 1000 });
      }).toPass({ timeout: 20000 });
      await expect(viewer.getByRole("button", { name: "Next photo" })).toBeFocused();
      expect(await viewer.evaluate((d) => d.scrollTop)).toBe(0);
      for (const name of ["Close", "Previous photo", "Next photo"]) {
        const box = (await viewer.getByRole("button", { name }).boundingBox())!;
        expect(box.y, name).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height, name).toBeLessThanOrEqual(h);
      }
      const img = viewer.locator("figure img");
      await expect
        .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
        .toBe(true);
      const photo = (await img.boundingBox())!;
      expect(photo.y).toBeGreaterThanOrEqual(-1);
      expect(photo.y + photo.height).toBeLessThanOrEqual(h + 1);
      // Its photos have no caption, so nothing lies below the photo:
      // there is no empty dark to scroll the ✕ away into (round 4: 60px).
      expect(await viewer.evaluate((d) => d.scrollHeight - d.clientHeight)).toBeLessThanOrEqual(1);
      // A tap on the band over the photo's top is a tap on the photo: it
      // closed the viewer in round 4.
      expect(photo.y, "the photo reaches under the band").toBeLessThanOrEqual(30);
      await page.touchscreen.tap(photo.x + photo.width / 2, 30);
      await expect(viewer).toBeVisible();
    });
  });
}

// No photo on the site has a caption yet, so one is written into
// /producing/amazon-mgm-studios's page data (its carousel captions are set,
// its photo-grid captions are all empty). With a caption a short screen's
// dialog scrolls: round 5 found the <dialog> itself became a Tab stop with an invisible ring, and Tab parked
// Previous and Next under the pinned band, Next's ring reading as the ✕'s.
// Chromium animates keyboard scrolling, so every reading waits for the scroll
// to settle (round 6: without that, this case failed 3 runs in 10 unmutated).
test.describe("on a short screen with a caption, 320×200", () => {
  test.use({ viewport: { width: 320, height: 200 }, bypassCSP: true });
  const caption = "The crowd at the reveal, an hour before the doors opened, every phone up.";

  async function openWithCaption(page: Page) {
    await page.route("**/producing/amazon-mgm-studios", async (route) => {
      const res = await route.fetch();
      const body = (await res.text()).replaceAll(
        "caption:null",
        `caption:${JSON.stringify(caption)}`,
      );
      await route.fulfill({ response: res, body });
    });
    await page.goto("/producing/amazon-mgm-studios");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    const opener = page.getByRole("button", { name: /^Open larger:/ }).first();
    const viewer = page.getByRole("dialog", { name: "Photo viewer" });
    await expect(async () => {
      await opener.click();
      await expect(viewer).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 20000 });
    await expect(viewer.getByText(caption)).toBeAttached();
    await expect(viewer.getByRole("button", { name: "Next photo" })).toBeFocused();
    return viewer;
  }

  // Resolves once the dialog's scrollTop has held still for 200ms.
  const settle = (viewer: Locator) =>
    viewer.evaluate(
      (d) =>
        new Promise<void>((done) => {
          let last = -1;
          let still = 0;
          const tick = () => {
            if (d.scrollTop === last) still += 1;
            else {
              last = d.scrollTop;
              still = 0;
            }
            if (still >= 4) done();
            else setTimeout(tick, 50);
          };
          tick();
        }),
    );

  // The band lets the pointer through, so elementFromPoint cannot see it
  // over an arrow: compare the arrow's top with the band's foot instead.
  const focused = (page: Page) =>
    page.evaluate(() => {
      const a = document.activeElement as HTMLElement;
      const band = document.querySelector("dialog[open] .viewer-bar")!.getBoundingClientRect();
      return {
        tag: a.tagName,
        name: a.getAttribute("aria-label") ?? a.tagName,
        top: a.getBoundingClientRect().top,
        bandFoot: band.bottom,
      };
    });

  test("/producing/amazon-mgm-studios: Tab never stops on the dialog, and a focused arrow is never under the band", async ({
    page,
  }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    const viewer = await openWithCaption(page);
    for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowDown");
    await settle(viewer);
    expect(await viewer.evaluate((d) => d.scrollTop)).toBeGreaterThan(0);
    const seen = new Set<string>();
    for (const key of ["Shift+Tab", "Tab", "Tab", "Tab", "Tab"]) {
      await page.keyboard.press(key);
      await settle(viewer);
      const f = await focused(page);
      expect(f.tag, key).not.toBe("DIALOG");
      // Past the last control Chromium hands focus to its own UI (BODY).
      if (f.name === "BODY") continue;
      seen.add(f.name);
      if (f.name !== "Close")
        expect(f.top, `${key}: ${f.name} is under the band`).toBeGreaterThanOrEqual(f.bandFoot - 1);
    }
    expect([...seen].sort()).toEqual(["Close", "Next photo", "Previous photo"]);
  });

  // Rounds 6 to 8 tried revealing a focused arrow when a keyboard scroll
  // settled; each version pulled back a later scroll from no key or press (a
  // screen reader's cursor, find in page), and the mechanism was removed. This
  // case guards against any such snap-back coming back.
  test("/producing/amazon-mgm-studios: a later scroll to the caption, from no key or press, stays put", async ({
    page,
  }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    const viewer = await openWithCaption(page);
    await page.waitForTimeout(1500);
    await viewer.evaluate((d) =>
      d.querySelector("figcaption")!.scrollIntoView({ block: "nearest" }),
    );
    await settle(viewer);
    const box = (await viewer.locator("figcaption").boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(200 + 1);
  });
});

// reddoorla/julia-johnson#11 and #12, the geometry and colour behind them.
const CAPTION_240 = (
  "The crowd at the reveal, an hour before the doors opened, every phone up; Julia's team " +
  "ran the floor, the stream and the walk-on from one desk at the back of the hall, a second " +
  "camera up on the balcony all night long, until the doors closed at two and the crew went home."
).slice(0, 240);

async function openOn(page: Page, path: string, caption?: string, nth = 0) {
  if (caption)
    await page.route(`**${path}`, async (route) => {
      const res = await route.fetch();
      const body = (await res.text()).replaceAll(
        "caption:null",
        `caption:${JSON.stringify(caption)}`,
      );
      await route.fulfill({ response: res, body });
    });
  await page.goto(path);
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
  const viewer = page.getByRole("dialog", { name: "Photo viewer" });
  await expect(async () => {
    await page
      .getByRole("button", { name: /^Open larger:/ })
      .nth(nth)
      .click();
    await expect(viewer).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 20000 });
  const img = viewer.locator("figure img");
  await expect
    .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
    .toBe(true);
  return viewer;
}

test.describe("a long caption on a phone, 320×568", () => {
  test.use({ viewport: { width: 320, height: 568 }, bypassCSP: true });
  // Padded clear of the arrows all the way down, a 240-character caption
  // ran 208px tall and left this portrait 240×300 (measured 2026-12-14; the
  // issue's 228px and 187×280 were another photo). The caption now clears
  // the arrows for its first two lines and takes the full width below:
  // 168px, and the photo 272×340.
  test("/producing/nba-2k-mart: below the arrows the caption takes the full width", async ({
    page,
  }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    const viewer = await openOn(page, "/producing/nba-2k-mart", CAPTION_240);
    const caption = viewer.locator("figcaption");
    const m = await caption.evaluate((el) => {
      // The caption's text alone, not the spacers that clear the arrows.
      const text = [...el.childNodes].find((n) => n.nodeType === 3 && n.textContent!.trim())!;
      const range = document.createRange();
      range.selectNodeContents(text);
      const lines = [...range.getClientRects()].filter((r) => r.width > 0);
      const arrows = [...el.closest("figure")!.querySelectorAll(".viewer-arrow")].map((a) =>
        a.getBoundingClientRect(),
      );
      return {
        widest: Math.max(...lines.map((r) => r.width)),
        between: arrows[1].left - arrows[0].right,
        // No line of text runs under an arrow.
        overlaps: lines.some((l) =>
          arrows.some(
            (a) => l.left < a.right && l.right > a.left && l.top < a.bottom && l.bottom > a.top,
          ),
        ),
        photo: el.closest("figure")!.querySelector("img")!.getBoundingClientRect().height,
      };
    });
    expect(m.overlaps, JSON.stringify(m)).toBe(false);
    expect(m.widest, JSON.stringify(m)).toBeGreaterThan(m.between);
    expect(m.photo, JSON.stringify(m)).toBeGreaterThan(300);
  });
});

test.describe("on a short screen, 320×200, with a caption", () => {
  test.use({ viewport: { width: 320, height: 200 }, bypassCSP: true });
  // The photo took the whole screen and the caption lay entirely below it,
  // with nothing saying there was more (#11, 2).
  test("/producing/amazon-mgm-studios: the caption's first line is in view on open", async ({
    page,
  }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    const viewer = await openOn(page, "/producing/amazon-mgm-studios", CAPTION_240);
    const top = await viewer.locator("figcaption").evaluate((el) => {
      const text = [...el.childNodes].find((n) => n.nodeType === 3 && n.textContent!.trim())!;
      const range = document.createRange();
      range.selectNodeContents(text);
      return [...range.getClientRects()].filter((r) => r.width > 0)[0].bottom;
    });
    expect(top).toBeLessThanOrEqual(200);
  });
});

// #129: that scroll showed the browser's own scrollbar.
test.describe("on a short screen, 1280×460, with a caption", () => {
  test.use({ viewport: { width: 1280, height: 460 }, bypassCSP: true });
  test("/producing/amazon-mgm-studios: the scrollbar is the thin one, in a set colour", async ({
    page,
  }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    const viewer = await openOn(page, "/producing/amazon-mgm-studios", CAPTION_240);
    const bar = await viewer.evaluate((d) => ({
      scrolls: d.scrollHeight > d.clientHeight,
      width: getComputedStyle(d).scrollbarWidth,
      color: getComputedStyle(d).scrollbarColor,
    }));
    expect(bar.scrolls).toBe(true);
    expect(bar.width).toBe("thin");
    expect(bar.color).not.toBe("auto");
  });
});

// #132: the short-screen breakpoint was in rem, which a media query reads
// from the reader's default size, so at 24px an ordinary phone took that
// layout, a caption 89px wide beside the arrows' padding.
test.describe("a phone with a 24px default font, 320×568", () => {
  test.use({ viewport: { width: 320, height: 568 }, bypassCSP: true });
  test("/producing/nba-2k-mart: the caption keeps the phone's layout, not the short screen's", async ({
    page,
    browserName,
  }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    await withDefaultFontSize(page, browserName, 24);
    const viewer = await openOn(page, "/producing/nba-2k-mart", CAPTION_240);
    const m = await viewer.locator("figcaption").evaluate((el) => {
      const s = getComputedStyle(el);
      return {
        text: el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight),
        photo: el.closest("figure")!.querySelector("img")!.getBoundingClientRect().height,
      };
    });
    expect(m.text, JSON.stringify(m)).toBeGreaterThan(200);
    expect(m.photo, JSON.stringify(m)).toBeGreaterThan(200);
  });
});

// #12: the bar lay over a short screen's photo on a 70% charcoal band, its
// top 60px dimmed. Only the controls stand over the photo now, and the ✕
// keeps 3:1 or better over a white photo on its own disc.
test.describe("on a short screen, 844×390", () => {
  test.use({ viewport: { width: 844, height: 390 } });
  test("/producing/amazon-mgm-studios: no band dims the photo's top, and the ✕ reads over white", async ({
    page,
  }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    const viewer = await openOn(page, "/producing/amazon-mgm-studios", undefined, 2);
    const m = await viewer.evaluate((d) => {
      const rgba = (c: string) => {
        const n = c.match(/[\d.]+/g)!.map(Number);
        return { r: n[0], g: n[1], b: n[2], a: n[3] ?? 1 };
      };
      const lum = ({ r, g, b }: { r: number; g: number; b: number }) => {
        const f = (v: number) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      const close = d.querySelector('[aria-label="Close"]')!;
      const bg = rgba(getComputedStyle(close).backgroundColor);
      const over = (v: number) => v * bg.a + 255 * (1 - bg.a);
      const ground = lum({ r: over(bg.r), g: over(bg.g), b: over(bg.b) });
      const glyph = lum(rgba(getComputedStyle(close).color));
      const [hi, lo] = [Math.max(ground, glyph), Math.min(ground, glyph)];
      const bar = d.querySelector(".viewer-bar")!;
      const photo = d.querySelector("figure img")!.getBoundingClientRect();
      return {
        contrast: (hi + 0.05) / (lo + 0.05),
        barGround: rgba(getComputedStyle(bar).backgroundColor).a,
        barFoot: bar.getBoundingClientRect().bottom,
        photoTop: photo.top,
      };
    });
    expect(m.photoTop, "the photo reaches under the bar").toBeLessThan(m.barFoot);
    expect(m.barGround, JSON.stringify(m)).toBe(0);
    expect(m.contrast, JSON.stringify(m)).toBeGreaterThanOrEqual(3);
  });
});

// #11 (3): in forced colours the ✕'s hover fill is dropped, and its glyph
// stood alone on the ground. Its transparent border is repainted there.
test.describe("in forced colours", () => {
  test.use({ forcedColors: "active" });
  test("/producing/amazon-mgm-studios: the ✕ has a drawn edge", async ({ page }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    const viewer = await openOn(page, "/producing/amazon-mgm-studios");
    const edge = await viewer.getByRole("button", { name: "Close" }).evaluate((el) => {
      const s = getComputedStyle(el);
      return {
        width: parseFloat(s.borderTopWidth),
        style: s.borderTopStyle,
        color: s.borderTopColor,
      };
    });
    expect(edge.width, JSON.stringify(edge)).toBeGreaterThan(0);
    expect(edge.style).toBe("solid");
    expect(edge.color).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
  });
});
