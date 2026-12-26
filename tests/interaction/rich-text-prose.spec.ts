import { expect, test } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "../smoke/routes";
import { withDefaultFontSize } from "./font-size";

// Lists and subheads in an editor's copy (reddoorla/julia-johnson#173).
// Tailwind's preflight takes a list's markers and a heading's size away, so a
// bulleted list read as loose lines and a subhead as a bold paragraph touching
// the one above it. The operator's answer (2026-12-26): standard bullets and
// numbers in the text colour, subheads in her heading font, one step larger
// than the body, with space above. Computed styles, so scaffold tier.
test.skip(process.env.REDDOOR_GATE_SERVER === "preview", "/dev/* 404s on a production build");

for (const slice of ["text_block", "rich_text"]) {
  test(`${slice}: lists have markers, subheads are larger and stand off the copy above`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dev/a11y-fixtures");
    const prose = page.locator(`section[data-slice-type="${slice}"] .richtext-block`);
    await expect(prose.locator("li")).toHaveCount(4);
    const read = await prose.evaluate((root) => {
      const box = (el: Element) => {
        const r = document.createRange();
        r.selectNodeContents(el);
        return r.getBoundingClientRect();
      };
      const list = (tag: string) => {
        const el = root.querySelector(tag)!;
        const li = el.querySelector("li")!;
        return {
          type: getComputedStyle(li).listStyleType,
          marker: getComputedStyle(li, "::marker").color,
          align: getComputedStyle(li).textAlign,
          // The marker hangs left of the words, inside the copy's own column.
          room: box(li).left - el.getBoundingClientRect().left,
          centred:
            root.getBoundingClientRect().left +
            root.getBoundingClientRect().right -
            el.getBoundingClientRect().left -
            el.getBoundingClientRect().right,
          above:
            el.getBoundingClientRect().top -
            el.previousElementSibling!.getBoundingClientRect().bottom,
        };
      };
      const p = root.querySelector("p")!;
      const h = root.querySelector("h2")!;
      const px = (el: Element, prop: "fontSize") => parseFloat(getComputedStyle(el)[prop]);
      return {
        ink: getComputedStyle(p).color,
        ul: list("ul"),
        ol: list("ol"),
        step: px(h, "fontSize") / px(p, "fontSize"),
        face: getComputedStyle(h).fontFamily,
        above: h.getBoundingClientRect().top - p.getBoundingClientRect().bottom,
        below: h.nextElementSibling!.getBoundingClientRect().top - h.getBoundingClientRect().bottom,
        body: px(p, "fontSize"),
      };
    });
    expect(read.ul.type).toBe("disc");
    expect(read.ol.type).toBe("decimal");
    for (const l of [read.ul, read.ol]) {
      expect(l.marker).toBe(read.ink);
      expect(["start", "left"]).toContain(l.align);
      expect(l.room).toBeGreaterThanOrEqual(read.body);
      expect(l.above).toBeCloseTo(read.body, 0);
    }
    // Centred copy's short list is centred as a block.
    if (slice === "rich_text") expect(Math.abs(read.ol.centred)).toBeLessThanOrEqual(1);
    expect(read.step).toBeCloseTo(1.25, 2);
    expect(read.face).toContain("Space Grotesk");
    expect(read.above).toBeGreaterThan(read.body);
    expect(read.above).toBeGreaterThan(read.below);
  });
}

test("a long word in a subhead stays in its column at 320 with a 24px default", async ({
  page,
  browserName,
}) => {
  await withDefaultFontSize(page, browserName, 24);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/dev/a11y-fixtures");
  const subhead = page.locator('section[data-slice-type="text_block"] h2');
  const [need, room] = await subhead.evaluate((h) => {
    h.textContent = "Telecommunications";
    return [h.scrollWidth, h.clientWidth];
  });
  expect(need).toBeLessThanOrEqual(room);
});

test("About's own lists keep their lines without bullets", async ({ page }) => {
  test.skip(isPlaceholderRepo, "needs the Prismic repository wired");
  await page.goto("/about");
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
  await page.getByRole("button", { name: /love/i }).click();
  const li = page.locator(".profile-panel li").first();
  await expect(li).toBeVisible();
  expect(await li.evaluate((el) => getComputedStyle(el).listStyleType)).toBe("none");
  expect(await li.evaluate((el) => getComputedStyle(el.parentElement!).paddingLeft)).toBe("0px");
});
