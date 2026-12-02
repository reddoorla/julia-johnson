import { expect, test, type Page } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "../smoke/routes";

// The About page set in the brand sheet's type scale (tokens.json, approved
// 2026-12-01). Computed sizes and families are design values, so this is
// scaffold tier: a human's change to the scale wins over these numbers.

const openAbout = async (page: Page, width: number) => {
  test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/about");
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
  for (const button of await page.locator("main button[aria-expanded]").all()) {
    await button.click();
    await expect(button).toHaveAttribute("aria-expanded", "true");
  }
};

const px = (v: string) => Number.parseFloat(v);

for (const [width, display] of [
  [390, 44],
  [1280, 64],
] as const) {
  test(`/about at ${width}: the headlines are the display step, ${display}px`, async ({ page }) => {
    await openAbout(page, width);
    const size = await page
      .getByText("Visionary & Doer.", { exact: true })
      .evaluate((el) => getComputedStyle(el).fontSize);
    expect(px(size)).toBe(display);
  });
}

test("/about: the section labels are tracked capitals in the text family, not the serif", async ({
  page,
}) => {
  await openAbout(page, 1280);
  const style = await page
    .getByRole("button", { name: "Experience" })
    .locator("span")
    .first()
    .evaluate((el) => {
      const s = getComputedStyle(el);
      return { family: s.fontFamily, size: s.fontSize, tracking: s.letterSpacing };
    });
  expect(style.family).toMatch(/^"?Instrument Sans/);
  expect(px(style.size)).toBe(13);
  expect(px(style.tracking)).toBeGreaterThan(0);
});

test("/about: a one-line section is her one-liner, in the italic serif", async ({ page }) => {
  await openAbout(page, 1280);
  const style = await page
    .getByText("Life is Schrödinger’s cat paradox", { exact: true })
    .evaluate((el) => {
      const s = getComputedStyle(el);
      return { family: s.fontFamily, style: s.fontStyle, size: s.fontSize };
    });
  expect(style.family).toMatch(/^"?Instrument Serif/);
  expect(style.style).toBe("italic");
  expect(px(style.size)).toBeGreaterThanOrEqual(24);
});

test("/about at 1280: Things I love runs in two columns", async ({ page }) => {
  await openAbout(page, 1280);
  const lefts = await page
    .getByRole("region", { name: "Things I love" })
    .locator("li")
    .evaluateAll(
      (els) => new Set(els.map((el) => Math.round(el.getBoundingClientRect().left))).size,
    );
  expect(lefts).toBe(2);
});

// R22: running text stops near 68 characters a line (the brand sheet's body
// step). Her panels hold short lines today, so the check sets her own
// Experience lines on one unwrapped line inside the panel for an average
// character width in its font, and divides the panel's width by it. At 760
// the page is still one column and the panel's track is ~705px, 82 of her
// characters, so the cap is what holds the measure. (A first cap of 68ch
// never bound: a "0" in Instrument Sans is 11px at 17px, so 68ch is 748px.)
test("/about at 760: a panel keeps a measure near 68 characters", async ({ page }) => {
  await openAbout(page, 760);
  const perLine = await page.getByRole("region", { name: "Experience" }).evaluate((el) => {
    const probe = document.createElement("span");
    probe.style.whiteSpace = "nowrap";
    probe.textContent = [...el.querySelectorAll("p")].map((p) => p.textContent).join(" ");
    el.append(probe);
    const charWidth = probe.getBoundingClientRect().width / probe.textContent.length;
    probe.remove();
    return el.getBoundingClientRect().width / charWidth;
  });
  expect(perLine).toBeLessThanOrEqual(70);
});
