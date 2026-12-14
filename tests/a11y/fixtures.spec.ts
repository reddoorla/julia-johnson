import { test, expect } from "@playwright/test";

import { axe } from "../interaction/axe";

const pages = [
  { path: "/dev/a11y-fixtures", name: "a11y fixtures" },
  { path: "/dev/animate-in", name: "animate-in demo" },
];

for (const { path, name } of pages) {
  test(`${name} has no axe violations`, { tag: "@smoke" }, async ({ page }) => {
    // Audit under reduced-motion: the animate-in effects no-op (elements render
    // at full opacity immediately), so axe never samples a mid-fade element —
    // whose blended color would trip a spurious color-contrast violation. This
    // is also the correct a11y baseline (motion-averse users see this state).
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    // The layout's skip link + main landmark render on every page (WCAG 2.4.1).
    await expect(page.locator('a[href="#main-content"]')).toHaveCount(1);
    await expect(page.locator("main#main-content")).toHaveCount(1);
    const results = await axe(page)
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations).toEqual([]);
    // axe files text the same colour as its ground (1:1) as "incomplete", not
    // a violation, in case it is hidden on purpose. A slice that sets a fixed
    // dark token on Night's black ground makes exactly that (#92: the
    // testimonial's quote and name were her black on her black), so it fails
    // here, as in tests/smoke/theme.spec.ts.
    const sameColour = (
      results.incomplete.find((v) => v.id === "color-contrast")?.nodes ?? []
    ).filter((n) =>
      n.any.some((c) => (c.data as { messageKey?: string } | null)?.messageKey === "equalRatio"),
    );
    expect(sameColour.map((n) => n.target.join(" "))).toEqual([]);
  });
}
