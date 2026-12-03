import { expect, test, type Locator } from "@playwright/test";
import { HYDRATED, HYDRATION_TIMEOUT, isPlaceholderRepo } from "../smoke/routes";

// Scaffold tier: the theme switch's geometry, computed colours and presses
// (the operator, 2026-12-02: "for the dark light make it a switch rather than
// just as sun/moon"). The bar at 1280 and the menu row at 390 draw one switch:
// its knob sits left on Night and right, filled, on Day, and its track is 3:1
// on the ground behind it in both themes (WCAG 1.4.11, which axe does not
// measure). The bar's presses are checked in a real browser: on an end, beside
// the glyphs, on the track, slipping off an end, and assistive tech's click.
test.skip(isPlaceholderRepo, "her nav needs the wired repository");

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

/** The track's border, the knob's fill and the ground behind the switch,
 *  each in sRGB (a canvas converts oklab and the like). */
const colours = (track: Locator) =>
  track.evaluate((el) => {
    const ctx = document.createElement("canvas").getContext("2d")!;
    const rgba = (css: string) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = css;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      return [r, g, b, a / 255];
    };
    // The grounds behind the switch, nearest first, down to the first opaque
    // one; the nav's is translucent (white at 95% over Night's body), so they
    // are composited from the bottom up.
    const layers: number[][] = [];
    for (let n: Element | null = el.parentElement; n; n = n.parentElement) {
      const bg = rgba(getComputedStyle(n).backgroundColor);
      if (bg[3] > 0) layers.push(bg);
      if (bg[3] === 1) break;
    }
    let ground = [255, 255, 255, 1];
    for (const top of layers.reverse())
      ground = [0, 1, 2].map((i) => top[i] * top[3] + ground[i] * (1 - top[3])).concat(1);
    const s = getComputedStyle(el);
    return {
      // The border's own alpha, times any opacity on the track itself.
      track: ((c) => [c[0], c[1], c[2], c[3] * Number(s.opacity)])(rgba(s.borderTopColor)),
      knob: rgba(getComputedStyle(el.firstElementChild!).backgroundColor),
      ground,
    };
  }) as Promise<{ track: Rgba; knob: Rgba; ground: Rgba }>;

const where = [
  { name: "the bar at 1280", width: 1280, height: 800, menu: false },
  { name: "the menu row at 390", width: 390, height: 844, menu: true },
];

for (const w of where) {
  for (const theme of ["night", "day"] as const) {
    test(`${w.name}: the switch shows ${theme}, at 3:1`, async ({ page }) => {
      if (theme === "day") await page.addInitScript(() => localStorage.setItem("jj-theme", "day"));
      await page.setViewportSize({ width: w.width, height: w.height });
      await page.goto("/about");
      await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
      await page.addStyleTag({
        content: "*,*::before,*::after{transition:none!important;animation:none!important;}",
      });
      let scope = page.getByRole("navigation");
      if (w.menu) {
        await page.getByRole("button", { name: "Open menu" }).click();
        scope = page.getByRole("dialog", { name: "Menu" });
      }
      const button = scope.getByRole("button", { name: "Light theme" });
      const track = button.getByTestId("theme-switch");
      await expect(track).toBeVisible();

      const box = (await track.boundingBox())!;
      const knob = (await track.locator("> span").boundingBox())!;
      const knobMid = knob.x + knob.width / 2 - box.x;
      if (theme === "night") expect(knobMid).toBeLessThan(box.width / 2);
      else expect(knobMid).toBeGreaterThan(box.width / 2);

      // The end labels, in the bar and the menu: the moon left of the track,
      // the sun right.
      const moon = (await button.getByTestId("theme-night").boundingBox())!;
      const sun = (await button.getByTestId("theme-day").boundingBox())!;
      expect(moon.x + moon.width / 2).toBeLessThan(box.x);
      expect(sun.x + sun.width / 2).toBeGreaterThan(box.x + box.width);

      // The button is a 44px target whatever the switch's size. Firefox
      // reports 2.75rem as 43.99999809px, so allow a hundredth of a pixel.
      const target = (await button.boundingBox())!;
      expect(target.height).toBeGreaterThanOrEqual(43.99);
      expect(target.width).toBeGreaterThanOrEqual(43.99);

      const c = await colours(track);
      expect(ratio(over(c.track, c.ground), c.ground)).toBeGreaterThanOrEqual(3);
      if (theme === "day")
        expect(ratio(over(c.knob, c.ground), c.ground)).toBeGreaterThanOrEqual(3);
      else expect(c.knob[3]).toBe(0);
    });
  }
}

// The knob follows a press, not only a stored theme. A pointer press beside
// the track, anywhere in that end of the button and not only on the glyph,
// shows that end's theme (#63, round 2: a press 2px above the moon turned
// Day on); a press on the track toggles.
test("the bar's knob follows a press", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/about");
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
  const button = page.getByRole("navigation").getByRole("button", { name: "Light theme" });
  const track = button.getByTestId("theme-switch");
  const side = async () => {
    const box = (await track.boundingBox())!;
    const knob = (await track.locator("> span").boundingBox())!;
    return knob.x + knob.width / 2 - box.x < box.width / 2 ? "left" : "right";
  };
  const b = (await button.boundingBox())!;
  const t = (await track.boundingBox())!;
  // Points in the button but off the glyphs: its top-left and bottom-right
  // corners, and the gaps beside the track.
  const nearMoon = [
    { x: 2, y: 2 },
    { x: t.x - b.x - 2, y: b.height / 2 },
  ];
  const nearSun = [
    { x: b.width - 2, y: b.height - 2 },
    { x: t.x + t.width - b.x + 2, y: b.height / 2 },
  ];
  for (const position of nearMoon) {
    await button.click({ position });
    expect(await side(), JSON.stringify(position)).toBe("left");
  }
  await track.click();
  expect(await side()).toBe("right");
  for (const position of nearSun) {
    await button.click({ position });
    expect(await side(), JSON.stringify(position)).toBe("right");
  }
  await button.getByTestId("theme-night").click();
  expect(await side()).toBe("left");
});

// The phone menu draws the bar's switch (the operator, 2026-12-02: "toggle is
// confusing on mobile"), and a tap behaves as a click does in the bar: the
// moon shows Night, the sun Day, the track flips.
test.describe("the menu's switch on a phone", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test("a tap on an end shows its theme; on the track it flips", async ({ page }) => {
    await page.goto("/about");
    await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
    await page.getByRole("button", { name: "Open menu" }).tap();
    const button = page
      .getByRole("dialog", { name: "Menu" })
      .getByRole("button", { name: "Light theme" });
    await expect(button).toBeVisible();
    for (const [target, pressed] of [
      ["theme-night", "false"],
      ["theme-day", "true"],
      ["theme-day", "true"],
      ["theme-switch", "false"],
      ["theme-switch", "true"],
      ["theme-night", "false"],
    ]) {
      await button.getByTestId(target).tap();
      await expect(button, target).toHaveAttribute("aria-pressed", pressed);
    }
  });
});

// #63, round 5: a mouse press that starts on an end and is released a few px
// onto the track (or the other way across the gap) keeps the end it started
// on. A press that starts on the track is a drag of the knob, and toggles.
test("a press that slips off an end keeps that end", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/about");
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
  const button = page.getByRole("navigation").getByRole("button", { name: "Light theme" });
  const mid = async (testId: string) => {
    const r = (await button.getByTestId(testId).boundingBox())!;
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  };
  const track = await mid("theme-switch");
  const drag = async (from: { x: number; y: number }, to: { x: number; y: number }) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 3 });
    await page.mouse.up();
  };
  const moon = await mid("theme-night");
  const sun = await mid("theme-day");
  // Night is the default: moon onto the track stays Night.
  await drag(moon, track);
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await drag(sun, track);
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await drag(sun, track);
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await drag(moon, sun);
  await expect(button).toHaveAttribute("aria-pressed", "false");
  // From the track to an end: a drag of the knob, so it toggles.
  await drag(track, moon);
  await expect(button).toHaveAttribute("aria-pressed", "true");
});

// #63, round 4: Firefox's assistive-tech activation (a screen reader in browse
// mode, speech control) sends mousedown, mouseup and click to the button
// itself, with detail 1, at its centre. That must toggle both ways, or one
// theme cannot be reached from the bar.
test("an assistive-tech click on the bar toggles both ways", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/about");
  await expect(page.locator(HYDRATED)).toBeAttached({ timeout: HYDRATION_TIMEOUT });
  const button = page.getByRole("navigation").getByRole("button", { name: "Light theme" });
  const activate = () =>
    button.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const at = {
        bubbles: true,
        cancelable: true,
        detail: 1,
        clientX: r.x + r.width / 2,
        clientY: r.y + r.height / 2,
      };
      for (const type of ["mousedown", "mouseup", "click"])
        el.dispatchEvent(new MouseEvent(type, at));
    });
  for (const pressed of ["true", "false", "true"]) {
    await activate();
    await expect(button).toHaveAttribute("aria-pressed", pressed);
  }
});
