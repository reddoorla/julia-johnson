import { expect, test, type Page } from "@playwright/test";
import {
  HYDRATED,
  HYDRATION_TIMEOUT,
  isPlaceholderRepo,
  asReturningVisitor,
} from "../smoke/routes";

// The page swap, frame by frame (scaffold tier: it pins the mechanism and
// compares pixels). Every animation is slowed 50 times through the DevTools
// protocol, so a screenshot lands in the middle of the 200ms cross-fade. There
// the content must be part way between the two pages while the nav is
// pixel for pixel what it is at rest: the nav has its own view-transition
// name, so it is snapshotted apart from the root and never fades, while the
// footer fades with the content (src/lib/utils/pageSwap.ts, app.css). Also
// pinned here, as design: a page change cross-fades; over the phone menu the
// whole screen fades, with the menu held into the swap and naming the page on
// its way while it loads; and a tap on the nav during the swap still lands.

/** The largest difference in any channel of any pixel between two PNGs of the
 *  same size, decoded by the browser (the repo carries no PNG decoder). */
function maxChannelDiff(page: Page, a: Buffer, b: Buffer): Promise<number> {
  return page.evaluate(
    async ([a64, b64]) => {
      const pixels = async (b64: string) => {
        // From bytes, not a data: URL, which the site's CSP refuses to fetch.
        const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
        const blob = new Blob([bytes], { type: "image/png" });
        const bmp = await createImageBitmap(blob);
        const c = new OffscreenCanvas(bmp.width, bmp.height);
        const ctx = c.getContext("2d")!;
        ctx.drawImage(bmp, 0, 0);
        return ctx.getImageData(0, 0, bmp.width, bmp.height).data;
      };
      const [pa, pb] = [await pixels(a64), await pixels(b64)];
      if (pa.length !== pb.length) return Infinity;
      let max = 0;
      for (let i = 0; i < pa.length; i++) max = Math.max(max, Math.abs(pa[i]! - pb[i]!));
      return max;
    },
    [a.toString("base64"), b.toString("base64")],
  );
}

for (const size of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test(`at ${size.width}, mid-swap the content is between pages and the nav has not moved a pixel`, async ({
    page,
    context,
  }) => {
    test.skip(isPlaceholderRepo, "needs her pages");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize(size);
    // From Privacy to home: neither is a nav tab, so the nav's own marks are
    // the same on both sides and any change in it is the swap's. From About,
    // the bar at 1280 rightly drops About's current-page underline as it
    // leaves (#127), which read as 229 levels of difference on one row of
    // pixels, the underline's, and nothing else.
    await page.goto("/privacy");
    await page.locator(HYDRATED).waitFor({ state: "attached", timeout: HYDRATION_TIMEOUT });

    const nav = page.locator("nav");
    const navBox = (await nav.boundingBox())!;
    const contentClip = { x: 0, y: navBox.height + 8, width: size.width, height: 300 };
    await expect(nav.locator("[aria-current]")).toHaveCount(0);
    const navAtRest = await page.screenshot({ clip: navBox });
    const before = await page.screenshot({ clip: contentClip });

    const names = await page.evaluate(() => {
      const of = (sel: string) => getComputedStyle(document.querySelector(sel)!).viewTransitionName;
      return { nav: of("nav"), footer: of("footer") };
    });
    // The nav is held; the footer moves between pages, so it fades with the
    // content (round 1: held, it cut in and out at its edges).
    expect(names.nav).not.toBe("none");
    expect(names.footer).toBe("none");

    const cdp = await context.newCDPSession(page);
    await cdp.send("Animation.enable");
    await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.02 });
    await page.evaluate(() => {
      const a = [...document.querySelectorAll("a")].find((l) => l.getAttribute("href") === "/");
      a!.click();
    });
    await expect
      .poll(() =>
        page.evaluate(() =>
          document
            .getAnimations()
            .some((a) => (a.effect as KeyframeEffect)?.pseudoElement?.includes("view-transition")),
        ),
      )
      .toBe(true);
    await page.waitForTimeout(3000);
    const navMid = await page.screenshot({ clip: navBox });
    const mid = await page.screenshot({ clip: contentClip });

    await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
    await expect(page).toHaveURL(/\/$/);
    await expect
      .poll(() =>
        page.evaluate(() =>
          document
            .getAnimations()
            .some((a) => (a.effect as KeyframeEffect)?.pseudoElement?.includes("view-transition")),
        ),
      )
      .toBe(false);
    const after = await page.screenshot({ clip: contentClip });

    // The nav's ground is 95% opaque, so compositing it over a different
    // backdrop can round one level off in a channel (measured at 390: at most
    // 1 of 255, on 70 pixels). A nav that fades or moves differs by far more.
    expect(
      await maxChannelDiff(page, navMid, navAtRest),
      "the nav mid-swap is the nav at rest",
    ).toBeLessThanOrEqual(2);
    expect(
      await maxChannelDiff(page, mid, before),
      "the content has started to change",
    ).toBeGreaterThan(16);
    expect(
      await maxChannelDiff(page, mid, after),
      "the content has not finished changing",
    ).toBeGreaterThan(16);
  });
}

/** Records each view transition the page starts, whether the phone menu was
 *  still open as it started, and the root's data-swap then. */
async function watchSwaps(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __swaps: { menuOpen: boolean; swap: string | null }[] };
    w.__swaps = [];
    const start = document.startViewTransition?.bind(document);
    if (!start) return;
    document.startViewTransition = ((update: () => Promise<void>) => {
      // Read as the swap starts: the outgoing snapshot is of this state.
      w.__swaps.push({
        menuOpen: !!document.getElementById("nav-menu"),
        swap: document.documentElement.getAttribute("data-swap"),
      });
      return start(update);
    }) as typeof document.startViewTransition;
  });
}
const swaps = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { __swaps: { menuOpen: boolean; swap: string | null }[] }).__swaps,
  );

test("a page change by the nav cross-fades, holding the nav", async ({ page }) => {
  test.skip(isPlaceholderRepo, "needs her pages");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await watchSwaps(page);
  await asReturningVisitor(page);
  await page.goto("/");
  await page.locator(HYDRATED).waitFor({ state: "attached", timeout: HYDRATION_TIMEOUT });
  await page.getByRole("navigation").getByRole("link", { name: "About" }).click();
  await expect(page).toHaveURL(/\/about$/);
  await expect.poll(() => swaps(page)).toEqual([{ menuOpen: false, swap: null }]);
});

test("through the phone menu the menu is held into a whole-screen fade, and names the page on its way while it loads", async ({
  page,
}) => {
  test.skip(isPlaceholderRepo, "needs her pages");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 390, height: 844 });
  await watchSwaps(page);
  await asReturningVisitor(page);
  await page.goto("/");
  await page.locator(HYDRATED).waitFor({ state: "attached", timeout: HYDRATION_TIMEOUT });
  // A slow load: the page data waits until the test lets it through.
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  await page.route("**/__data.json*", async (route) => {
    await held;
    await route.continue();
  });
  await page.getByRole("button", { name: "Open menu" }).click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await menu.getByRole("link", { name: "Producing" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Opening" })).toHaveText(
    "Opening Producing…",
  );
  release();
  await expect(page).toHaveURL(/\/producing$/);
  await expect(menu).toHaveCount(0);
  await expect.poll(() => swaps(page)).toEqual([{ menuOpen: true, swap: "whole" }]);
  await expect(page.locator("html")).not.toHaveAttribute("data-swap", /./);
});

test("a tap on a nav link during the swap still lands", async ({ page, context }) => {
  test.skip(isPlaceholderRepo, "needs her pages");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await asReturningVisitor(page);
  await page.goto("/");
  await page.locator(HYDRATED).waitFor({ state: "attached", timeout: HYDRATION_TIMEOUT });
  const contact = page.getByRole("navigation").getByRole("link", { name: "Contact" });
  const box = (await contact.boundingBox())!;
  // Slowed, so the swap is certainly running when the second tap comes.
  const cdp = await context.newCDPSession(page);
  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.1 });
  await page.getByRole("navigation").getByRole("link", { name: "About" }).click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        document
          .getAnimations()
          .some((a) => (a.effect as KeyframeEffect)?.pseudoElement?.includes("view-transition")),
      ),
    )
    .toBe(true);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page).toHaveURL(/\/contact$/);
});
