import { expect, test } from "@playwright/test";
import { axe } from "../interaction/axe";
import { HYDRATED, HYDRATION_TIMEOUT, asReturningVisitor, isPlaceholderRepo } from "./routes";

// A video grid reads as a gallery of images (the operator, 2026-12-14: "they
// should read as images in the gallery"): a file video has no control bar
// until it is played, and every tile is one named play button. What a visitor
// would call a bug: a tile they cannot name or reach, a press that does not
// start the video, a playing video with no controls to pause it, or a video
// that cannot be played at all without JavaScript. Touch rests on the tile
// being a native <button>: a tap is a click.
test.skip(isPlaceholderRepo, "needs the real Prismic content");

const PLAY = /^Play video: .+/;

test(
  "a file video in a grid is a named play button; pressing it plays, with controls",
  { tag: "@smoke" },
  async ({ page }) => {
    await asReturningVisitor(page);
    await page.goto("/producing/wwe-2k");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });

    // A file tile: the play button that sits beside a <video>. Pin both by
    // the video's name, because the tile stops matching once its button goes.
    const title = await page
      .locator("main div:has(> video):has(> button) > video")
      .first()
      .getAttribute("aria-label");
    const video = page.locator("main video").and(page.getByLabel(title!, { exact: true }));
    const play = page.getByRole("button", { name: `Play video: ${title}`, exact: true });
    await expect(play).toBeVisible();
    await expect(video).not.toHaveAttribute("controls");
    // The quiet tile is checked once hydrated: the axe gate's own pass runs at
    // load, which can land before hydration (review round 2).
    const scan = await axe(page)
      .include("main")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(scan.violations.map((v) => v.id)).toEqual([]);

    // Record the browser's own `play` event: the press asked the video to
    // play, whether or not this Chromium can decode the file.
    await video.evaluate((v) =>
      v.addEventListener("play", () => v.setAttribute("data-test-played", ""), { once: true }),
    );
    // Keyboard: the button takes focus, and Enter presses it.
    await play.focus();
    await page.keyboard.press("Enter");

    await expect(video).toHaveAttribute("data-test-played");
    await expect(video).toHaveAttribute("controls");
    await expect(video).toBeFocused();
    await expect(play).toHaveCount(0);
  },
);

test(
  "a YouTube video in a grid is a named play button that swaps in the player",
  { tag: "@smoke" },
  async ({ page }) => {
    await asReturningVisitor(page);
    // Stop the player at the network: the gate checks our swap, not YouTube.
    await page.route("https://www.youtube-nocookie.com/**", (r) =>
      r.fulfill({ status: 200, contentType: "text/html", body: "<title>player</title>" }),
    );
    await page.goto("/producing/adidab");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });

    // Open a wall's "Show more" fold, if there is one, so a content edit that
    // moves the first YouTube tile into it does not turn this red.
    const more = page.locator("main details:not([open]) > summary");
    if (await more.count()) await more.first().click();

    // A YouTube tile is a play button that carries its poster as an <img>
    // (a photo tile's button is "Open larger: …").
    const play = page
      .locator("main button[aria-label^='Play video: ']:has(> img)")
      .filter({ visible: true })
      .first();
    await expect(play).toHaveAccessibleName(PLAY);
    const title = (await play.getAttribute("aria-label"))!.replace(/^Play video: /, "");
    await play.focus();
    await page.keyboard.press("Enter");
    // The button is gone once the player is in; the pressed tile's player
    // carries its title.
    await expect(
      page
        .locator("main iframe[src*='youtube-nocookie.com/embed/']")
        .and(page.getByTitle(title, { exact: true })),
    ).toBeAttached();
  },
);

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test(
    "a file video in a grid keeps the browser's controls, so it still plays",
    { tag: "@smoke" },
    async ({ page }) => {
      await page.goto("/producing/wwe-2k");
      // No file video without its controls, and no overlay over one that only
      // script could answer. (YouTube tiles need script either way.)
      await expect(page.locator("main video").first()).toBeAttached();
      await expect(page.locator("main video:not([controls])")).toHaveCount(0);
      await expect(page.locator("main video ~ button[aria-label^='Play video: ']")).toHaveCount(0);
    },
  );
});
