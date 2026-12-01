import { expect, test } from "@playwright/test";
import prismicConfig from "../../prismic.config.json" with { type: "json" };

// The photo viewer's Previous/Next must sit inside Modal's panel without the
// visitor scrolling it. Review round 2 measured them starting at y=800 on a
// 1440×900 screen, below a panel that ends at 90vh: the photo was capped at
// 80vh, and the panel's padding, caption and arrows did not fit in the rest.
// Geometry, so this is scaffold tier: jsdom performs no layout.
const isPlaceholderRepo = prismicConfig.repositoryName === "your-prismic-repo-name";

for (const size of [
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
]) {
  for (const path of ["/producing/amazon-mgm-studios", "/nairobi"]) {
    test(`${path} at ${size.width}×${size.height}: the viewer's arrows fit in its panel`, async ({
      page,
    }) => {
      test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
      await page.setViewportSize(size);
      await page.goto(path);
      await expect(page.locator("html[data-hydrated]")).toBeAttached({ timeout: 20000 });
      const opener = page.getByRole("button", { name: /^Open larger:/ }).first();
      const viewer = page.getByRole("dialog", { name: "Photo viewer" });
      await expect(async () => {
        await opener.click();
        await expect(viewer).toBeVisible({ timeout: 1000 });
      }).toPass({ timeout: 20000 });
      const img = viewer.locator("figure img");
      await expect(img).toBeVisible();
      await img.evaluate((el: HTMLImageElement) =>
        el.complete ? null : new Promise((r) => el.addEventListener("load", r, { once: true })),
      );
      const fit = await viewer.evaluate((dialog) => {
        const next = dialog.querySelector('[aria-label="Next photo"]')!.getBoundingClientRect();
        // The scrolling panel is the nearest overflow-y:auto ancestor of the arrows.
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
