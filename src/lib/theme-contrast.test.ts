import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, it, expect } from "vitest";

/**
 * The palette a site sets in `app.css` has to be legible where the TEMPLATE
 * already spends it, and nothing checked that.
 *
 * What went wrong, on roalson-interests 2026-09-17: the brand's secondary
 * colour is a light warm grey, it was assigned to `--color-secondary`, and that
 * token is a TEXT role in eight places the site never touched — the footer
 * copyright, `Field.svelte`'s description, the eyebrows on LeadText,
 * TextColumns and Testimonial, the testimonial role line, the contact intro and
 * a dev fixture. So one token assignment failed axe on every page that renders
 * a footer, at 1.97:1. It was caught by the a11y gate, which is late: the gate
 * needs a built site and a browser, it names one node rather than the class,
 * and on a fresh clone it is pointed at fixtures and would not have run on a
 * real page at all.
 *
 * The naming is what makes this a trap. `--color-secondary` asserts that the
 * token is text-capable, and a brand's "secondary colour" very often is not.
 *
 * So this is a unit test, and it fails in milliseconds with no browser. It
 * encodes the pairs the template's own markup composes; a site that changes the
 * palette runs it unchanged and learns immediately.
 */

const AA_NORMAL_TEXT = 4.5;

/** Tokens the template renders as text on a LIGHT ground. */
// `ground` is text on an `ink` fill (VideoGrid's "show more" on hover): on
// Night that is black on white.
const LIGHT_GROUND_TEXT = ["secondary", "primary", "dark", "black", "ground"] as const;
/** The light grounds those land on. */
const LIGHT_GROUNDS = ["background", "white"] as const;

/** Tokens the template renders as text on a DARK ground. */
const DARK_GROUND_TEXT = ["white", "ink-muted", "ink"] as const;
/** The dark grounds those land on. */
const DARK_GROUNDS = ["primary", "dark", "black", "surface", "ground"] as const;

/**
 * `bg-light` is deliberately NOT in LIGHT_GROUNDS. It is a ground the template
 * uses (17 occurrences), but no component currently puts a `text-*` token
 * inside one — in the only file where both appear, `/dev/animate-in`, they are
 * siblings. Asserting the pair today would fail the template's own placeholder
 * palette, where `secondary` #6b7280 on `light` #e5e7eb measures 3.90:1.
 *
 * That measurement is the point of this comment rather than a reason to ignore
 * it: the pair is one nesting away from being real, and it is already below AA
 * in the shipped defaults. If you put secondary text on `bg-light`, add "light"
 * to LIGHT_GROUNDS and fix whichever value then fails.
 */
const KNOWN_UNCOMPOSED_GROUND = "light";

type Rgb = [number, number, number];

/** CSS named colours the theme actually uses. Not a general parser — an
 *  unknown value throws below rather than being silently skipped. */
const NAMED: Record<string, string> = { white: "#ffffff", black: "#000000" };

function parseThemeColors(css: string): Record<string, string> {
  const block = css.match(/@theme\s*\{([\s\S]*?)\n\}/);
  if (!block) throw new Error("app.css has no @theme block");
  const out: Record<string, string> = {};
  for (const m of block[1].matchAll(/--color-([a-z0-9-]+):\s*([^;]+);/g)) {
    out[m[1]] = m[2].trim();
  }
  return out;
}

/**
 * An achromatic `oklch(L 0 H)`, the form app.css gives Tailwind's none-hued
 * greys (#152). With chroma 0, OKLab's a and b are 0, every LMS cone response
 * equals L, and linear sRGB is L³ in all three channels; this is that value,
 * sRGB-encoded to 8 bits (`oklch(20.5% 0 0)` is #171717, neutral-900). The
 * hue must be a number: a `none` hue is exactly what axe cannot parse, so this
 * guard refuses it too. Null for anything else.
 */
function achromaticOklch(value: string): Rgb | null {
  const m = /^oklch\(\s*([\d.]+)(%?)\s+0(?:\.0+)?%?\s+-?[\d.]+(?:deg)?\s*\)$/i.exec(value);
  if (!m) return null;
  const lightness = Number(m[1]) / (m[2] ? 100 : 1);
  const linear = lightness ** 3;
  const encoded = linear <= 0.0031308 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - 0.055;
  const channel = Math.round(Math.min(1, Math.max(0, encoded)) * 255);
  return [channel, channel, channel];
}

function toRgb(value: string, token: string): Rgb {
  const grey = achromaticOklch(value);
  if (grey) return grey;
  const v = NAMED[value] ?? value;
  if (!v.startsWith("#")) {
    throw new Error(
      `--color-${token} is "${value}", which this guard cannot measure. ` +
        `Use a hex value, an achromatic oklch(L 0 0), or add it to NAMED if it is a named colour.`,
    );
  }
  const h = v.slice(1).length === 3 ? v.slice(1).replace(/./g, (c) => c + c) : v.slice(1);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
}

/** WCAG 2.x relative luminance. */
function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// cwd-relative, not `import.meta.url`: every suite here runs under jsdom (see
// vite.config.ts), where import.meta.url is not a file: URL and readFileSync
// throws "The URL must be of scheme file". Vitest's cwd is the repo root.
const REPO_ROOT = process.cwd();
// Comments stripped: a comment that quotes `--color-x: value` would
// otherwise be read as a declaration, or swallow the real one after it. A
// quoted string is kept whole, so a `/*` inside one (`content: "/*"`, an
// @source glob) cannot start a comment.
const css = readFileSync(resolve(REPO_ROOT, "src/app.css"), "utf8").replace(
  /("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|\/\*[\s\S]*?\*\//g,
  (_match, quoted: string | undefined) => quoted ?? "",
);
const colors = parseThemeColors(css);

/** Every .svelte file under src/. A plain walk rather than fs.globSync, which
 *  needs Node 22 while package.json#engines allows 20. */
function svelteFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) svelteFiles(full, acc);
    else if (entry.name.endsWith(".svelte")) acc.push(full);
  }
  return acc;
}

function resolveToken(token: string): Rgb {
  const raw = colors[token] ?? NAMED[token];
  if (raw === undefined) throw new Error(`No --color-${token} in app.css @theme`);
  return toRgb(raw, token);
}

describe("theme contrast", () => {
  it.each(LIGHT_GROUND_TEXT.flatMap((text) => LIGHT_GROUNDS.map((ground) => ({ text, ground }))))(
    "text-$text on bg-$ground meets AA",
    ({ text, ground }) => {
      const ratio = contrast(resolveToken(text), resolveToken(ground));
      expect(
        ratio,
        `--color-${text} on --color-${ground} is ${ratio.toFixed(2)}:1, below AA ` +
          `(${AA_NORMAL_TEXT}:1). The template renders text-${text} on this ground, so ` +
          `this fails on every page that does. Either darken --color-${text}, or — if the ` +
          `brand colour must stay as it is — give it a fill-only token of its own and set ` +
          `--color-${text} to an AA-safe value. Do not silence this by changing the pair.`,
      ).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
    },
  );

  it.each(DARK_GROUND_TEXT.flatMap((text) => DARK_GROUNDS.map((ground) => ({ text, ground }))))(
    "text-$text on bg-$ground meets AA",
    ({ text, ground }) => {
      const ratio = contrast(resolveToken(text), resolveToken(ground));
      expect(
        ratio,
        `--color-${text} on --color-${ground} is ${ratio.toFixed(2)}:1, below AA.`,
      ).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
    },
  );

  /**
   * The none-hued Tailwind tokens app.css overrides with a 0 hue (#152) are
   * in this @theme block, so a `text-neutral-*` in src is classified here
   * like any other token, and this guard has to be able to measure it. The
   * overrides are checked against Tailwind's own theme.css: every colour it
   * writes with a `none` component must be overridden here with a value this
   * guard can measure, so a dropped or reverted override fails. The converter
   * is checked on literals, against Tailwind's own sRGB values for
   * neutral-900 and neutral-50.
   */
  it("measures the achromatic oklch tokens, and refuses a none hue", () => {
    const achromatic = Object.keys(colors).filter((t) =>
      /^oklch\(\s*[\d.]+%?\s+0(?:\.0+)?%?\s/i.test(colors[t]),
    );
    for (const token of achromatic) expect(() => resolveToken(token), token).not.toThrow();
    const tailwind = readFileSync(resolve(REPO_ROOT, "node_modules/tailwindcss/theme.css"), "utf8");
    const entries = [...tailwind.matchAll(/--color-([a-z0-9-]+):\s*([^;]+);/g)];
    expect(entries.length, "read no colours from Tailwind's theme.css").toBeGreaterThan(0);
    for (const [, token, value] of entries) {
      if (/\bnone\b/.test(value)) expect(() => resolveToken(token), token).not.toThrow();
    }
    expect(toRgb("oklch(20.5% 0 0)", "t")).toEqual([23, 23, 23]);
    expect(toRgb("oklch(98.5% 0 0)", "t")).toEqual([250, 250, 250]);
    expect(() => toRgb("oklch(20.5% 0 none)", "neutral-900")).toThrow(/cannot measure/);
  });

  /**
   * Completeness, so the lists above cannot quietly fall behind the markup.
   * A new `text-<token>` class is a new claim that the token is legible
   * somewhere; this fails until someone says which ground it lands on.
   */
  it("every text-<theme token> in src is classified by ground", () => {
    const files = svelteFiles(resolve(REPO_ROOT, "src"));
    const known = new Set<string>([...LIGHT_GROUND_TEXT, ...DARK_GROUND_TEXT]);
    const themeTokens = Object.keys(colors).filter((t) => !["transparent", "current"].includes(t));
    const found = new Set<string>();
    for (const file of files) {
      const src = readFileSync(file, "utf8");
      for (const m of src.matchAll(/\btext-([a-z0-9-]+)\b/g)) {
        if (themeTokens.includes(m[1])) found.add(m[1]);
      }
    }
    const unclassified = [...found].filter((t) => !known.has(t));
    expect(
      unclassified,
      `These tokens are used as text but are not in LIGHT_GROUND_TEXT or ` +
        `DARK_GROUND_TEXT, so their contrast is unmeasured: ${unclassified.join(", ")}. ` +
        `Add each to the list matching the ground it renders on.`,
    ).toEqual([]);
    // Guard the guard: if this found nothing at all, the scan is broken.
    expect(found.size).toBeGreaterThan(0);
    expect(KNOWN_UNCOMPOSED_GROUND).toBe("light");
  });
});

/**
 * Day. The @theme values above are Night's. `[data-theme="day"]` in app.css
 * swaps the moving roles; these are the pairs a Day page composes: text on
 * the page ground and on a raised surface, and `ground` as text on an `ink`
 * fill. And `[data-theme="night"]`, the pin the footer and the photo viewer
 * carry, must say exactly what @theme says, or a pinned area drifts from the
 * page it is meant to match.
 */
function themeBlock(name: string): Record<string, string> {
  const block = css.match(new RegExp(`\\[data-theme="${name}"\\]\\s*\\{([^}]*)\\}`));
  if (!block) throw new Error(`app.css has no [data-theme="${name}"] block`);
  return Object.fromEntries(
    [...block[1].matchAll(/--color-([a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]),
  );
}

describe("Day's contrast", () => {
  const day = themeBlock("day");
  const dayToken = (token: string) => toRgb(day[token] ?? colors[token], token);

  it.each(
    ["ink", "ink-muted"].flatMap((text) =>
      ["ground", "surface"].map((ground) => ({ text, ground })),
    ),
  )("text-$text on bg-$ground meets AA in Day", ({ text, ground }) => {
    const ratio = contrast(dayToken(text), dayToken(ground));
    expect(ratio, `Day ${text} on ${ground} is ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(
      AA_NORMAL_TEXT,
    );
  });

  it("text-ground on bg-ink meets AA in Day", () => {
    expect(contrast(dayToken("ground"), dayToken("ink"))).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  it("moves the page: Day's ground and ink differ from Night's", () => {
    for (const token of ["ground", "ink", "surface", "ink-muted"])
      expect(day[token], token).not.toBe(colors[token]);
  });

  it("pins Night with exactly @theme's values", () => {
    const night = themeBlock("night");
    expect(Object.keys(night).sort()).toEqual(Object.keys(day).sort());
    for (const [token, value] of Object.entries(night)) expect(value, token).toBe(colors[token]);
  });
});

/**
 * Her palette is desaturated: black, white, warm greys on her black's own hue
 * and near-neutral light greys for Day (the operator, 2026-12-08: "kill the
 * nairobi colors, happy with just a desaturated palette"). The ceiling
 * separates greys from colours, not today's greys from tomorrow's: her black
 * is OKLCH chroma 0.008 and the line grey 0.011, while the Nairobi greys this
 * replaced were 0.026 (stone) and 0.029 (dust) and its accents on this site
 * 0.09 (saddle) to 0.12 (coat); the brand palette's sand, 0.05, was never a
 * site token. A warmer grey can move under the ceiling; a Nairobi colour
 * cannot come back as a `--color-*` declaration anywhere in app.css.
 *
 * Not covered: Tailwind's own palette classes (the form's red error
 * state), arbitrary values (a hex in square brackets after a utility
 * name), colours in a component's <style> block, an inline `style=` or
 * SVG fill or stroke attribute, and in app.css itself a colour written on
 * a property (`a { color: #c47a45 }`) or a custom property outside
 * `--color-*`.
 * Those are not her palette tokens. Keep class names out of this comment:
 * Tailwind scans test files too, and a class written here ships in the CSS.
 */
const CHROMA_CEILING = 0.02;

/** OKLCH chroma of an sRGB colour (Ottosson's OKLab). */
function chroma([r8, g8, b8]: Rgb): number {
  const [r, g, b] = [r8, g8, b8].map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return Math.hypot(a, bb);
}

describe("a desaturated palette", () => {
  it("measures chroma: grey is 0, her black is under the ceiling, stone and coat are over it", () => {
    expect(chroma([128, 128, 128])).toBeLessThan(0.0005);
    expect(chroma(toRgb("#1f1e1a", "black"))).toBeLessThan(CHROMA_CEILING);
    expect(chroma(toRgb("#9d9282", "stone"))).toBeGreaterThan(CHROMA_CEILING);
    expect(chroma(toRgb("#c47a45", "coat"))).toBeGreaterThan(0.1);
  });

  // Every `--color-*` declaration in app.css, in any block: @theme, the theme
  // blocks, `:root[data-theme="day"]`, a second @theme, a base-layer :root.
  const all = [...css.matchAll(/--color-([A-Za-z0-9_-]+)\s*:\s*([^;}]+)/g)]
    .map((m, i) => ({ i, t: m[1], v: m[2].trim() }))
    .filter(({ t }) => !["transparent", "current"].includes(t));

  it("reads every colour declaration", () => {
    expect(all.length).toBeGreaterThan(20);
  });

  it.each(all)("--color-$t (declaration $i) is grey", ({ t, v }) => {
    const c = chroma(toRgb(v, t));
    expect(
      c,
      `--color-${t} is ${v}, OKLCH chroma ${c.toFixed(3)}, over ${CHROMA_CEILING}. ` +
        `Her palette is black, white and greys: no accent colour.`,
    ).toBeLessThanOrEqual(CHROMA_CEILING);
  });
});
