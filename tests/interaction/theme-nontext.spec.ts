import { expect, test } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "../smoke/routes";

// Scaffold tier: computed colours. axe does not measure non-text contrast
// (WCAG 1.4.11), so the carousel's inactive dots, the one UI part that is
// only a colour on the page ground, are measured here in both themes (round
// 1: `bg-ink/40` on Day's white was 2.47:1).
test.skip(isPlaceholderRepo, "the carousel is on her case studies");

type Rgba = [number, number, number, number];
const over = (top: Rgba, under: Rgba): Rgba => [
  ...([0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])) as [number, number, number]),
  1,
];
const lum = ([r, g, b]: Rgba) =>
  [r, g, b]
    .map((c) => c / 255)
    .map((s) => (s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a: Rgba, b: Rgba) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

for (const theme of ["night", "day"] as const) {
  test(`the carousel's inactive dots are 3:1 on the ${theme} ground`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("jj-theme", t), theme);
    await page.goto("/producing/amazon-mgm-studios");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    const dot = page
      .locator('button[aria-label^="Go to slide"]:not([aria-current]) > span')
      .first();
    await expect(dot).toBeAttached();
    // Computed colours come back in whatever space the utility wrote
    // (Tailwind's opacity steps are oklab), so a canvas turns each into sRGB.
    const [fill, ground] = (await dot.evaluate((el) => {
      const ctx = document.createElement("canvas").getContext("2d")!;
      const rgba = (css: string) => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = css;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
        return [r, g, b, a / 255];
      };
      return [
        rgba(getComputedStyle(el).backgroundColor),
        rgba(getComputedStyle(document.body).backgroundColor),
      ];
    })) as [Rgba, Rgba];
    const g = ground;
    expect(ratio(over(fill, g), g)).toBeGreaterThanOrEqual(3);
  });
}
