import { INTRO_ATTR } from "../../src/lib/intro/first-visit-script.js";
import { expect, test, type Page } from "@playwright/test";
import { isPlaceholderRepo, HYDRATION_TIMEOUT } from "../smoke/routes";

// The first-visit intro, as built (scaffold tier: frames, geometry, timing).
// The gate (tests/smoke/first-visit-intro.spec.ts) holds what a visitor would
// call a bug; this holds how it was drawn: the site never shows between the
// mark and the reel, the page under the mark is out of reach, the reel stops
// the moment a close begins, and the reel and its button fit the screen.

/** Per frame, from before the first paint: is the cover up, and how opaque is
 *  the lightbox. */
async function watchFrames(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __f: { cover: boolean; box: number | null }[] };
    w.__f = [];
    const tick = () => {
      const c = document.querySelector("[data-intro-cover]");
      const d = document.querySelector<HTMLDialogElement>("dialog");
      w.__f.push({
        cover: !!c && getComputedStyle(c).display !== "none",
        box: d?.open ? +getComputedStyle(d).opacity : null,
      });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

for (const size of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
  { width: 1280, height: 720 },
]) {
  test(`at ${size.width}×${size.height} the site never shows between the mark and the reel, and the reel and Play fit`, async ({
    page,
  }) => {
    test.skip(isPlaceholderRepo, "needs her home page");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize(size);
    await watchFrames(page);
    await page.goto("/");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: HYDRATION_TIMEOUT });
    await expect.poll(() => dialog.evaluate((d) => +getComputedStyle(d).opacity)).toBe(1);
    const frames = await page.evaluate(
      () => (window as unknown as { __f: { cover: boolean; box: number | null }[] }).__f,
    );
    // From the first frame with the cover up (frames before <body> has
    // parsed paint nothing at all), it stays up until the lightbox is opaque.
    const first = frames.findIndex((f) => f.cover);
    expect(first).toBeGreaterThanOrEqual(0);
    const gaps = frames.slice(first).filter((f) => !f.cover && (f.box === null || f.box < 1));
    expect(gaps).toEqual([]);

    const video = (await dialog.locator("video").boundingBox())!;
    const play = (await dialog.getByRole("button", { name: "Play" }).boundingBox())!;
    expect(video.y).toBeGreaterThanOrEqual(0);
    expect(play.y).toBeGreaterThanOrEqual(video.y + video.height);
    expect(play.y + play.height).toBeLessThanOrEqual(size.height);
    expect(video.x).toBeGreaterThanOrEqual(0);
    expect(video.x + video.width).toBeLessThanOrEqual(size.width);
  });
}

test("a click outside stops the reel as the fade begins", async ({ page }) => {
  test.skip(isPlaceholderRepo, "needs her home page");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible({ timeout: HYDRATION_TIMEOUT });
  // From the reel at rest: closed while still fading in, it closes at once.
  await expect(page.locator("html")).toHaveAttribute(INTRO_ATTR, "reel");
  await dialog.getByRole("button", { name: "Play" }).click();
  await expect(dialog.getByRole("button", { name: "Pause" })).toBeVisible();
  const video = await dialog.locator("video").elementHandle();
  await page.mouse.click(8, 792);
  // Still in the document, mid-fade, and already paused.
  expect(await video!.evaluate((v: HTMLVideoElement) => [v.isConnected, v.paused])).toEqual([
    true,
    true,
  ]);
});

test("with reduced motion the mark is still from its first frame", async ({ page }) => {
  test.skip(isPlaceholderRepo, "needs her home page");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const mark = page.locator("[data-intro-cover] img");
  await expect(mark).toBeVisible();
  expect(
    await mark.evaluate((img) => [img.getAnimations().length, getComputedStyle(img).opacity]),
  ).toEqual([0, "1"]);
  await expect(page.getByRole("dialog")).toBeVisible({ timeout: HYDRATION_TIMEOUT });
});

test("under the mark the page is out of reach: Tab reaches nothing behind the cover", async ({
  page,
}) => {
  test.skip(isPlaceholderRepo, "needs her home page");
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-intro", "mark");
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("BODY");
  await expect(page.getByRole("dialog")).toBeVisible({ timeout: HYDRATION_TIMEOUT });
  await expect(page.getByRole("dialog").getByRole("button", { name: "Play" })).toBeFocused();
});

test("in a light forced-colours theme the mark still shows", async ({ browser }) => {
  test.skip(isPlaceholderRepo, "needs her home page");
  const context = await browser.newContext({ forcedColors: "active", colorScheme: "light" });
  const page = await context.newPage();
  await page.goto("/");
  const mark = page.locator("[data-intro-cover] img");
  await expect(mark).toBeVisible();
  await page.waitForTimeout(1000);
  const shot = await mark.screenshot();
  const spread = await page.evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const bmp = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const c = new OffscreenCanvas(bmp.width, bmp.height).getContext("2d")!;
    c.drawImage(bmp, 0, 0);
    const d = c.getImageData(0, 0, bmp.width, bmp.height).data;
    let lo = 255;
    let hi = 0;
    for (let i = 0; i < d.length; i += 4) {
      lo = Math.min(lo, d[i]!);
      hi = Math.max(hi, d[i]!);
    }
    return hi - lo;
  }, shot.toString("base64"));
  // A visible mark is ink on ground; a vanished one is one flat colour.
  expect(spread).toBeGreaterThan(128);
  await context.close();
});

test("a press on the dark released on the reel does not close it", async ({ page }) => {
  test.skip(isPlaceholderRepo, "needs her home page");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible({ timeout: HYDRATION_TIMEOUT });
  const video = (await dialog.locator("video").boundingBox())!;
  for (const target of [
    { x: video.x + video.width / 2, y: video.y + video.height / 2 },
    await dialog
      .getByRole("button", { name: "Play" })
      .boundingBox()
      .then((b) => ({ x: b!.x + b!.width / 2, y: b!.y + b!.height / 2 })),
  ]) {
    await page.mouse.move(195, 820);
    await page.mouse.down();
    await page.mouse.move(target.x, target.y, { steps: 4 });
    await page.mouse.up();
    await expect(dialog).toBeVisible();
  }
  // And a press and release both on the dark does.
  await page.mouse.click(195, 820);
  await expect(dialog).toHaveCount(0);
});

test("two quick Escapes during the fade-in close it and leave no intro state behind", async ({
  page,
}) => {
  test.skip(isPlaceholderRepo, "needs her home page");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible({ timeout: HYDRATION_TIMEOUT });
  // Mid fade-in: the second Escape cannot be held back, so it closes at once.
  await page.keyboard.press("Escape");
  await page.waitForTimeout(50);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  // Past the fade-in's fallback timer, nothing has set the state back.
  await page.waitForTimeout(1000);
  await expect(page.locator("html")).not.toHaveAttribute(INTRO_ATTR, /.*/);
});

test("before the app has loaded, the page under the cover is out of reach too", async ({
  page,
}) => {
  test.skip(isPlaceholderRepo, "needs her home page");
  // Hold the app's entry back: the head script has put the cover up, and
  // nothing has run onMount yet. In a build the entry is under
  // _app/immutable/entry/; under `vite dev`, which the suite runs, it is
  // .svelte-kit/generated/dev/client/app.js and kit's runtime entry.js
  // (reddoorla/julia-johnson#51 review, round 3: the first pattern matched
  // only the build, so in the suite the app hydrated and this case proved
  // nothing).
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  let holding = 0;
  await page.route(
    /\/(_app\/immutable\/entry\/|\.svelte-kit\/generated\/(dev\/)?client\/|kit\/src\/runtime\/client\/entry\.js)/,
    async (route) => {
      holding += 1;
      await held;
      await route.continue();
    },
  );
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("html")).toHaveAttribute("data-intro", "");
  // The negative control: the hold really holds. The entry was asked for and
  // not given, and a moment later the app has still not taken over.
  await expect.poll(() => holding).toBeGreaterThan(0);
  await page.waitForTimeout(500);
  await expect(page.locator("html")).toHaveAttribute("data-intro", "");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("BODY");
  release();
  await expect(page.getByRole("dialog")).toBeVisible({ timeout: HYDRATION_TIMEOUT });
});

test("in Day, the canvas around the intro is Night too: no light stripe at the scrollbar's gutter", async ({
  page,
}) => {
  test.skip(isPlaceholderRepo, "needs her home page");
  await page.addInitScript(() => {
    try {
      localStorage.setItem("jj-theme", "day");
    } catch {
      // Storage blocked: the page is Night, and the case below still holds.
    }
  });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-intro", /.*/);
  // The canvas paints the gutter a classic scrollbar reserves; Playwright
  // hides scrollbars, so the canvas colour is read rather than the strip.
  const canvas = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  expect(await canvas()).toBe("rgb(31, 30, 26)");
  await expect(page.getByRole("dialog")).toBeVisible({ timeout: HYDRATION_TIMEOUT });
  expect(await canvas()).toBe("rgb(31, 30, 26)");
  await page.keyboard.press("Escape");
  await expect(page.locator("html")).not.toHaveAttribute(INTRO_ATTR, /.*/);
  await expect.poll(canvas).not.toBe("rgb(31, 30, 26)");
});

test("in Day, as the lightbox fades out, the canvas fades to the page's white with it", async ({
  page,
}) => {
  test.skip(isPlaceholderRepo, "needs her home page");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    try {
      localStorage.setItem("jj-theme", "day");
    } catch {
      // Storage blocked: the page is Night, and the check below is moot.
    }
  });
  await page.goto("/");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible({ timeout: HYDRATION_TIMEOUT });
  await expect.poll(() => dialog.evaluate((d) => +getComputedStyle(d).opacity)).toBe(1);
  // Per frame through the close: the lightbox's opacity, and how dark the
  // canvas is (its red channel; Night's is 31, Day's white 255).
  await page.evaluate(() => {
    const w = window as unknown as { __fade: { box: number; red: number }[] };
    w.__fade = [];
    const tick = () => {
      const d = document.querySelector("dialog");
      if (!d?.open) return;
      const bg = getComputedStyle(document.documentElement).backgroundColor;
      const red = Number(/\d+/.exec(bg)?.[0] ?? 255);
      w.__fade.push({ box: +getComputedStyle(d).opacity, red });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  const fade = await page.evaluate(
    () => (window as unknown as { __fade: { box: number; red: number }[] }).__fade,
  );
  // Once the lightbox is more than half gone, the canvas is past half way to
  // white too: never a dark gutter beside a light page.
  const late = fade.filter((f) => f.box < 0.5);
  expect(late.length).toBeGreaterThan(0);
  expect(late.filter((f) => f.red < 143)).toEqual([]);
});

/** Day, from before the first paint. */
async function asDay(page: Page) {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("jj-theme", "day");
    } catch {
      // Storage blocked: no intro starts, and the checks below fail, which
      // is the safe way round.
    }
  });
}

type Frame = { cover: boolean; box: number | null; red: number };

/** Per frame from now: is the cover up, how opaque is the lightbox (null once
 *  it has closed), and how dark is the canvas (its red channel: Night 31, Day's
 *  white 255). Stops on its own ten frames after the lightbox, once seen open,
 *  has gone. */
async function watchClose(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __c: Frame[] };
    w.__c = [];
    (window as unknown as { __cDone: boolean }).__cDone = false;
    let after = 0;
    let seen = false;
    const tick = () => {
      const c = document.querySelector("[data-intro-cover]");
      const d = document.querySelector<HTMLDialogElement>("dialog");
      // The canvas is the root's background, or, when that is transparent
      // (no intro state in Day), the body's, which the browser propagates.
      let bg = getComputedStyle(document.documentElement).backgroundColor;
      if (/^rgba\(.*, 0\)$/.test(bg)) bg = getComputedStyle(document.body).backgroundColor;
      w.__c.push({
        cover: !!c && getComputedStyle(c).display !== "none",
        box: d?.open ? +getComputedStyle(d).opacity : null,
        red: Number(/\d+/.exec(bg)?.[0] ?? 255),
      });
      if (d?.open) seen = true;
      else if (seen) after += 1;
      if (after < 10) requestAnimationFrame(tick);
      else (window as unknown as { __cDone: boolean }).__cDone = true;
    };
    requestAnimationFrame(tick);
  });
}

const closeFrames = async (page: Page) => {
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __cDone?: boolean }).__cDone))
    .toBe(true);
  return page.evaluate(() => (window as unknown as { __c: Frame[] }).__c);
};

/** A frame that shows the page (no cover, the lightbox gone or under half)
 *  beside a dark canvas: in Day, a dark gutter beside a light page. */
const darkBesidePage = (f: Frame) => !f.cover && (f.box === null || f.box < 0.5) && f.red < 143;

test("with reduced motion in Day, the canvas is the page's white from the first frame after a close", async ({
  page,
}) => {
  test.skip(isPlaceholderRepo, "needs her home page");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await asDay(page);
  await page.goto("/");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible({ timeout: HYDRATION_TIMEOUT });
  await expect(page.locator("html")).toHaveAttribute(INTRO_ATTR, "reel");
  await watchClose(page);
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toHaveCount(0);
  const frames = await closeFrames(page);
  expect(frames.some((f) => f.box === null)).toBe(true);
  expect(frames.filter(darkBesidePage)).toEqual([]);
});

test("closing during the fade-in never shows the page beside a dark canvas", async ({ page }) => {
  test.skip(isPlaceholderRepo, "needs her home page");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await asDay(page);
  await page.goto("/");
  await watchClose(page);
  // In the first frame the lightbox is open, well inside its 450ms fade-in,
  // read the state and press ✕ in the same frame, rather than racing the fade
  // from here.
  const state = await page.evaluate(
    (attr) =>
      new Promise<string | null>((done) => {
        const tick = () => {
          const d = document.querySelector<HTMLDialogElement>("dialog");
          const x = d?.querySelector<HTMLButtonElement>('button[aria-label="Close"]');
          if (!d?.open || !x) return requestAnimationFrame(tick);
          const at = document.documentElement.getAttribute(attr);
          x.click();
          done(at);
        };
        requestAnimationFrame(tick);
      }),
    INTRO_ATTR,
  );
  expect(state).toBe("mark");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const frames = await closeFrames(page);
  expect(frames.some((f) => f.box === null)).toBe(true);
  expect(frames.filter(darkBesidePage)).toEqual([]);
  await expect(page.locator("html")).not.toHaveAttribute(INTRO_ATTR, /.*/);
});

test("focus moved in the instant between a close and its close event stays where it was moved", async ({
  page,
}) => {
  test.skip(isPlaceholderRepo, "needs her home page");
  await reachReel(page);
  // A Tab that lands before the dialog's close event, which comes a task
  // after close(): stand-in, move focus to the nav's first link in a
  // microtask, once the code that called close() has finished.
  await page.evaluate(() => {
    const close = HTMLDialogElement.prototype.close;
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement, ...a) {
      close.apply(this, a as []);
      queueMicrotask(() => document.querySelector<HTMLElement>("nav a[href]")?.focus());
    };
  });
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => document.activeElement?.closest("nav") !== null)).toBe(true);
});

test("two Escapes then a Tab: the first close, still fading, does not take focus back later", async ({
  page,
}) => {
  test.skip(isPlaceholderRepo, "needs her home page");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await reachReel(page);
  await expect
    .poll(() => page.getByRole("dialog").evaluate((d) => +getComputedStyle(d).opacity))
    .toBe(1);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(50);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to main content" });
  await expect(skip).toBeFocused();
  // Past the first close's 450ms fade, focus is still where the Tab put it.
  await page.waitForTimeout(800);
  await expect(skip).toBeFocused();
});

test("two Escapes and a Tab straight after: the Tab still starts at the top of the page", async ({
  page,
}) => {
  test.skip(isPlaceholderRepo, "needs her home page");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await reachReel(page);
  await expect
    .poll(() => page.getByRole("dialog").evaluate((d) => +getComputedStyle(d).opacity))
    .toBe(1);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(50);
  // The second Escape, which the browser closes on its own, and a Tab sent
  // back to back, so the Tab lands before the dialog's close event (round 7:
  // with a reset the browser ignored, it reached the footer).
  const cdp = await page.context().newCDPSession(page);
  const key = (key: string, code: string, vk: number) =>
    (["keyDown", "keyUp"] as const).map((type) =>
      cdp.send("Input.dispatchKeyEvent", { type, key, code, windowsVirtualKeyCode: vk }),
    );
  await Promise.all([...key("Escape", "Escape", 27), ...key("Tab", "Tab", 9)]);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
});

async function reachReel(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("dialog")).toBeVisible({ timeout: HYDRATION_TIMEOUT });
  await expect(page.locator("html")).toHaveAttribute(INTRO_ATTR, "reel");
}
