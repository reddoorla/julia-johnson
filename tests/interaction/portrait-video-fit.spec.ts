import { expect, test } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "../smoke/routes";

// A portrait video shows at its own shape: never pillarboxed in a 16:9 frame,
// never cropped, and never taller than the screen (the operator's ask for (e),
// 2026-12-01). /producing/nba-2k-mart has two 1080×1920 files. The source's
// shape is read from the file itself (its metadata, in a detached <video>),
// not from the page's own numbers, so a page that agreed with itself while
// the file disagreed would still fail. Geometry, so this is scaffold tier.

for (const size of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test(`/producing/nba-2k-mart at ${size.width}×${size.height}: each portrait video's box matches its file's shape and fits the screen`, async ({
    page,
  }) => {
    test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
    await page.setViewportSize(size);
    await page.goto("/producing/nba-2k-mart");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    const videos = page.locator("main video");
    await expect(videos.first()).toBeAttached();

    const measured = await videos.evaluateAll((els) =>
      Promise.all(
        (els as HTMLVideoElement[]).map(
          (el) =>
            new Promise<{ box: number; file: number; height: number; src: string }>(
              (resolve, reject) => {
                const probe = document.createElement("video");
                probe.preload = "metadata";
                probe.muted = true;
                probe.onloadedmetadata = () => {
                  const r = el.getBoundingClientRect();
                  resolve({
                    box: r.width / r.height,
                    file: probe.videoWidth / probe.videoHeight,
                    height: r.height,
                    src: el.currentSrc || el.src,
                  });
                };
                probe.onerror = () => reject(new Error(`no metadata for ${el.src}`));
                probe.src = el.src;
              },
            ),
        ),
      ),
    );

    const portraits = measured.filter((m) => m.file < 1);
    // The page has two portrait files; a pass needs them measured.
    expect(portraits.length).toBeGreaterThanOrEqual(2);
    for (const m of portraits) {
      // Within 1%: a 16:9 frame around a 9:16 file is off by a factor of 3.2.
      expect(Math.abs(m.box / m.file - 1), m.src).toBeLessThan(0.01);
      expect(m.height, m.src).toBeLessThanOrEqual(size.height);
    }
  });
}

// A lone portrait still stands at the cap. Flex grow factors that sum to under
// 1 fill only that share of a line, so WWE 2K's one 1080×1920 video, alone in
// its row, once rendered 203×360 in a 360px row instead of 360×640.
test("/producing/wwe-2k at 1280×800: the lone portrait video stands at the 80svh cap", async ({
  page,
}) => {
  test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/producing/wwe-2k");
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
  const boxes = await page
    .locator("main video")
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect));
  const portraits = boxes.filter((b) => b.width < b.height);
  expect(portraits).toHaveLength(1);
  expect(portraits[0].height).toBeGreaterThan(800 * 0.8 - 2);
  expect(portraits[0].height).toBeLessThanOrEqual(800 * 0.8 + 1);
});
