import { expect, test } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, asReturningVisitor, isPlaceholderRepo } from "./routes";

// A video grid reads as a gallery of images (the operator, 2026-12-14: "they
// should read as images in the gallery"): a file video has no control bar
// until it is played, and every tile is one named play button. What a visitor
// would call a bug: a tile they cannot name or reach, a press that does not
// start the video, or a playing video with no controls to pause it.
test.skip(isPlaceholderRepo, "needs the real Prismic content");

test(
  "a file video in a grid is a named play button; pressing it plays, with controls",
  { tag: "@smoke" },
  async ({ page }) => {
    await asReturningVisitor(page);
    await page.goto("/producing/wwe-2k");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });

    const video = page.locator("main video").first();
    await expect(video).not.toHaveAttribute("controls");
    const title = await video.getAttribute("aria-label");
    const play = page.getByRole("button", { name: `Play video: ${title}` });
    await expect(play).toBeVisible();

    // Record the browser's own `play` event: the press asked the video to
    // play, whether or not this Chromium can decode the file.
    await video.evaluate((v) =>
      v.addEventListener("play", () => v.setAttribute("data-test-played", ""), { once: true }),
    );
    // Keyboard first: focus reaches the tile, and Enter presses it.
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

    // adidab mixes file videos and YouTube ones; a YouTube tile is the
    // button that carries its poster as an <img>.
    const youtube = page
      .locator("main div:has(> button[aria-label^='Play video: '] > img)")
      .first();
    await expect(youtube.getByRole("button", { name: /^Play video: .+/ })).toBeVisible();
    await youtube.getByRole("button").click();
    // The tile stops matching once its button is gone, so look page-wide.
    await expect(page.locator("main iframe[src*='youtube-nocookie.com/embed/']")).toHaveCount(1);
  },
);
