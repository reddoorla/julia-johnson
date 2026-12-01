import { expect, test } from "@playwright/test";

// Windows contrast themes repaint the footer's ground with the theme's Canvas
// but leave the monogram <img> as drawn. Its ink is white, so in a light theme
// it vanished white-on-white (review round 1 on #7, 2026-12-01). This measures
// what a visitor sees: the darkest and lightest pixels inside the mark's box
// must differ by at least 3:1, the non-text contrast floor.
for (const colorScheme of ["light", "dark"] as const) {
  test(`the footer's JJ mark stays visible in a ${colorScheme} contrast theme`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ forcedColors: "active", colorScheme });
    try {
      const page = await context.newPage();
      await page.goto("/privacy");
      const mark = page
        .getByRole("contentinfo")
        .getByRole("link", { name: "Julia Johnson, home" })
        .locator("img");
      await mark.scrollIntoViewIfNeeded();
      await expect
        .poll(() => mark.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
        .toBe(true);
      const shot = (await mark.screenshot()).toString("base64");
      const ratio = await page.evaluate(async (b64) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        const { data } = ctx.getImageData(0, 0, img.width, img.height);
        const lin = (c: number) => {
          const s = c / 255;
          return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        };
        let lo = 1;
        let hi = 0;
        for (let i = 0; i < data.length; i += 4) {
          const l = 0.2126 * lin(data[i]) + 0.7152 * lin(data[i + 1]) + 0.0722 * lin(data[i + 2]);
          lo = Math.min(lo, l);
          hi = Math.max(hi, l);
        }
        return (hi + 0.05) / (lo + 0.05);
      }, shot);
      expect(ratio).toBeGreaterThanOrEqual(3);
    } finally {
      await context.close();
    }
  });
}
