import { expect, test, type Page } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "../smoke/routes";

// The page swap, frame by frame (scaffold tier: it pins the mechanism and
// compares pixels). Every animation is slowed 50 times through the DevTools
// protocol, so a screenshot lands in the middle of the 200ms cross-fade. There
// the content must be part way between the two pages while the nav is
// pixel for pixel what it is at rest: the nav and the footer have their own
// view-transition names, so they are snapshotted apart from the root and never
// fade (src/lib/utils/pageSwap.ts, app.css).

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
    await page.goto("/about");
    await page.locator(HYDRATED).waitFor({ state: "attached", timeout: HYDRATION_TIMEOUT });

    const nav = page.locator("nav");
    const navBox = (await nav.boundingBox())!;
    const contentClip = { x: 0, y: navBox.height + 8, width: size.width, height: 300 };
    const navAtRest = await page.screenshot({ clip: navBox });
    const before = await page.screenshot({ clip: contentClip });

    const names = await page.evaluate(() => {
      const of = (sel: string) => getComputedStyle(document.querySelector(sel)!).viewTransitionName;
      return { nav: of("nav"), footer: of("footer") };
    });
    expect(names.nav).not.toBe("none");
    expect(names.footer).not.toBe("none");
    expect(names.nav).not.toBe(names.footer);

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
