import { expect, test } from "@playwright/test";
import { isPlaceholderRepo, HYDRATION_TIMEOUT } from "../smoke/routes";

// The first-visit intro's two races against a clock, in the nightly tier
// (package.json test:nightly), beside the modal scroll lock: real behaviour a
// visitor would notice, but each waits on a timer.

test("if the app never loads, the cover lifts and the site shows", async ({ page }) => {
  test.skip(isPlaceholderRepo, "needs her home page");
  // Every script the app is built from, refused: the head script runs,
  // nothing takes the cover over, and its own 6s failsafe lifts it. By type,
  // not path: on preview the stylesheet is under /_app/ too, and refusing it
  // left no cover to lift (found in #82 review, round 3).
  await page.route("**/*", (r) =>
    r.request().resourceType() === "script" ? r.abort() : r.fallback(),
  );
  await page.goto("/");
  await expect(page.locator("[data-intro-cover]")).toBeVisible();
  await expect(page.locator("[data-intro-cover]")).toBeHidden({ timeout: 10_000 });
});

// The head script also asks document.fonts for the cover's face. A browser
// without document.fonts (EdgeHTML, old Safari) must still get the failsafe:
// the font call once came first and its throw skipped the timer (#82 review,
// round 3). Scripts refused by type, as above.
test("without document.fonts, the cover still lifts if the app never loads", async ({ page }) => {
  test.skip(isPlaceholderRepo, "needs her home page");
  await page.addInitScript(() =>
    Object.defineProperty(document, "fonts", { value: undefined, configurable: true }),
  );
  await page.route("**/*", (r) =>
    r.request().resourceType() === "script" ? r.abort() : r.fallback(),
  );
  await page.goto("/");
  await expect(page.locator("[data-intro-cover]")).toBeVisible();
  await expect(page.locator("[data-intro-cover]")).toBeHidden({ timeout: 10_000 });
});

test("the page behind does not scroll while the reel is up", async ({ page }) => {
  test.skip(isPlaceholderRepo, "needs her home page");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("dialog")).toBeVisible({ timeout: HYDRATION_TIMEOUT });
  expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).toBe("hidden");
  await page.mouse.wheel(0, 600);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

// julia-johnson#67: Escape and Tab sent back to back, as key rollover does.
// When the close is instant (under reduced motion, or during the lightbox's
// fade-in, while <html> is still in the `mark` state), the Tab was lost:
// focus stayed on <body>, and only a second Tab reached the skip link. A race
// against the close, so nightly, not the gate. Over CDP, so nothing waits
// between the two keys.
type Outcome = { state: string | null; landed: boolean; at: string };

/** One fresh first visit: open the lightbox, wait `after` ms, send Escape and
 *  Tab back to back. Returns the intro's state as the Escape arrived, and
 *  whether the Tab reached the skip link. */
async function escapeThenTab(
  browser: import("@playwright/test").Browser,
  reducedMotion: "reduce" | "no-preference",
  after: number,
): Promise<Outcome> {
  const context = await browser.newContext({ reducedMotion });
  try {
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    const key = (type: "keyDown" | "keyUp", key: string, code: number) =>
      cdp.send("Input.dispatchKeyEvent", {
        type,
        key,
        code: key,
        windowsVirtualKeyCode: code,
        nativeVirtualKeyCode: code,
      });
    // The intro's state as the Escape arrives, read in the page: a read
    // before sending can be a frame stale, the fade-in ending in between.
    await page.addInitScript(() =>
      addEventListener(
        "keydown",
        (e) => {
          if (e.key === "Escape")
            document.documentElement.dataset.stateAtEscape =
              document.documentElement.getAttribute("data-intro") ?? "none";
        },
        { capture: true, once: true },
      ),
    );
    await page.goto("/");
    if (reducedMotion === "reduce")
      await expect(page.locator("html")).toHaveAttribute("data-intro", "reel", {
        timeout: HYDRATION_TIMEOUT,
      });
    else await page.locator("dialog[open]").waitFor({ timeout: HYDRATION_TIMEOUT });
    if (after) await page.waitForTimeout(after);
    await key("keyDown", "Escape", 27);
    await key("keyUp", "Escape", 27);
    await key("keyDown", "Tab", 9);
    await key("keyUp", "Tab", 9);
    // A fade-out (from `reel`, with motion) keeps the dialog up for its
    // length; an instant close is gone at once.
    await expect(page.locator("dialog[open]")).toHaveCount(0);
    return await page.evaluate(() => ({
      state: document.documentElement.dataset.stateAtEscape ?? null,
      landed: document.activeElement?.textContent === "Skip to main content",
      at: document.activeElement?.tagName ?? "none",
    }));
  } finally {
    await context.close();
  }
}

test.describe("Escape then Tab at once still reaches the skip link", () => {
  test.skip(isPlaceholderRepo, "needs her home page");
  test.setTimeout(300_000);

  test("under reduced motion, 20 of 20", async ({ browser }) => {
    const lost: string[] = [];
    for (let run = 0; run < 20; run++) {
      const { state, landed, at } = await escapeThenTab(browser, "reduce", 0);
      if (!landed) lost.push(`run ${run}: Escape in ${state}, focus on ${at}`);
    }
    expect(lost, "runs whose Tab was lost").toEqual([]);
  });

  // Only runs whose keys reached the lightbox while it was still fading in
  // count: a run that came after the fade has ended is the fade-out's case.
  test("during the fade-in, with motion, 20 of 20", async ({ browser }) => {
    const lost: string[] = [];
    let counted = 0;
    for (let attempt = 0; counted < 20 && attempt < 60; attempt++) {
      const after = [0, 50, 150, 250][attempt % 4];
      const { state, landed, at } = await escapeThenTab(browser, "no-preference", after);
      if (state !== "mark") continue;
      counted++;
      if (!landed) lost.push(`${after}ms, attempt ${attempt}: focus on ${at}`);
    }
    expect(counted, "runs that reached the fade-in").toBe(20);
    expect(lost, "runs whose Tab was lost").toEqual([]);
  });
});
