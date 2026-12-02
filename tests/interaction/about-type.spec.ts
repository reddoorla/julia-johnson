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

// In the two-column layout the headline column is 321px at 768 and 441px at
// 1024. At 64px each title broke in two there (round 1), so the three titles
// read as six equal lines. Each title holds one line at every width here.
for (const width of [768, 1024, 1280]) {
  test(`/about at ${width}: each headline is one line`, async ({ page }) => {
    await openAbout(page, width);
    for (const line of ["Creative Producer.", "Experiential Producer.", "Visionary & Doer."]) {
      const { height, leading } = await page.getByText(line, { exact: true }).evaluate((el) => {
        const s = getComputedStyle(el);
        return { height: el.getBoundingClientRect().height, leading: parseFloat(s.lineHeight) };
      });
      expect(height, line).toBeLessThan(leading * 1.5);
    }
  });
}

// A line that wraps must not read as a new item (round 1): her lines carry no
// bullets, so the space between two items has to be larger than the step
// from a wrapped line to its second line. The check writes a long entry into
// Things I love and compares the two steps.
test("/about at 390: a wrapped line sits closer than the next item", async ({ page }) => {
  await openAbout(page, 390);
  const { wrapStep, itemStep } = await page
    .getByRole("region", { name: "Things I love" })
    .evaluate((el) => {
      const first = el.querySelector("li")!;
      first.textContent = "Sleeping under the stars on the long drive home from Joshua Tree";
      const range = document.createRange();
      range.selectNodeContents(first);
      const tops = [...new Set([...range.getClientRects()].map((r) => Math.round(r.top)))];
      const next = first.nextElementSibling!;
      const nextRange = document.createRange();
      nextRange.selectNodeContents(next);
      return {
        wrapStep: tops[1] - tops[0],
        itemStep: Math.round(nextRange.getClientRects()[0].top) - tops[tops.length - 1],
      };
    });
  expect(wrapStep).toBeGreaterThan(0);
  expect(itemStep - wrapStep).toBeGreaterThanOrEqual(6);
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
