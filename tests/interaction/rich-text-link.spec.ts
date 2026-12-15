import { expect, test } from "@playwright/test";

// A link in a Prismic rich-text body must read as a link without its colour
// (WCAG 1.4.1; reddoorla/julia-johnson#90). Tailwind's preflight gives an <a>
// its parent's colour and no underline, so a hyperlink span rendered exactly
// like the words around it. axe does not catch this: its link-in-text-block
// rule passed the fixture's bare link. A computed style, so scaffold tier.
//
// The fixture page carries the link in LeadText's body on Night's ground.
test.skip(process.env.REDDOOR_GATE_SERVER === "preview", "/dev/* 404s on a production build");

test("a link in a rich-text body is underlined", async ({ page }) => {
  await page.goto("/dev/a11y-fixtures");
  const link = page.getByRole("link", { name: "her work" });
  await expect(link).toHaveAttribute("href", "https://example.com");
  const style = await link.evaluate((a) => {
    const own = getComputedStyle(a);
    const text = getComputedStyle(a.parentElement!);
    return { line: own.textDecorationLine, parentLine: text.textDecorationLine };
  });
  // Control: the paragraph around it is not underlined, so "underline" is the
  // link's own, not inherited from a wrapper.
  expect(style.parentLine).toBe("none");
  expect(style.line).toBe("underline");
});
