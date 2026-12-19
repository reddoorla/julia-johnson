// Renders static/og-default.jpg, the share card for every page without its own
// meta_image: "JJ" over "JULIA JOHNSON" in the display face, white on black,
// as on the black panel of the 12-08 brand sheet. Chromium lays the text out
// from static/fonts/jj-display.woff2, with the kerning and -0.01em tracking the
// site's logo gets, so a face swap is a re-run. Bump DEFAULT_OG_IMAGE's ?v= in
// src/lib/seo.ts after re-running it.
//
// Usage: node scripts/og-card.mjs [out.jpg]
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const WIDTH = 1200;
const HEIGHT = 630;
const GROUND = "#1f1e1a";
const INK = "#ffffff";
const JJ_CAP_PX = 190;
const NAME_CAP_PX = 56;
const GAP_PX = 64;
const out = process.argv[2] ?? fileURLToPath(new URL("../static/og-default.jpg", import.meta.url));

const font = readFileSync(new URL("../static/fonts/jj-display.woff2", import.meta.url)).toString(
  "base64",
);

const html = `<!doctype html>
<html><head><style>
@font-face {
  font-family: "JJ Display";
  src: url(data:font/woff2;base64,${font}) format("woff2");
  font-weight: 800;
  font-display: block;
}
html, body { margin: 0; }
body {
  width: ${WIDTH}px; height: ${HEIGHT}px; background: ${GROUND}; color: ${INK};
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  font-family: "JJ Display"; font-weight: 800; text-transform: uppercase;
  letter-spacing: -0.01em; line-height: 1;
}
.mark { display: block; text-box: trim-both cap alphabetic; }
</style></head>
<body><span class="mark" id="jj">JJ</span><span class="mark" id="name">Julia Johnson</span></body></html>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: WIDTH, height: HEIGHT },
    deviceScaleFactor: 1,
  });
  await page.setContent(html);
  const result = await page.evaluate(
    async ({ jjCap, nameCap, gap }) => {
      await document.fonts.ready;
      const loaded = [...document.fonts].some(
        (f) => f.family.replaceAll('"', "") === "JJ Display" && f.status === "loaded",
      );
      if (!loaded) return { loaded };
      const c = document.createElement("canvas").getContext("2d");
      c.font = '800 1000px "JJ Display"';
      const cap = c.measureText("H").actualBoundingBoxAscent / 1000;
      const jj = document.getElementById("jj");
      const name = document.getElementById("name");
      jj.style.fontSize = `${jjCap / cap}px`;
      name.style.fontSize = `${nameCap / cap}px`;
      name.style.marginTop = `${gap}px`;
      const box = (el) => {
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height };
      };
      return { loaded, cap, jj: box(jj), name: box(name) };
    },
    { jjCap: JJ_CAP_PX, nameCap: NAME_CAP_PX, gap: GAP_PX },
  );
  if (!result.loaded) {
    throw new Error("JJ Display did not load; refusing to render the card in a fallback face");
  }
  await page.screenshot({ path: out, type: "jpeg", quality: 90 });
  console.log(JSON.stringify(result));
} finally {
  await browser.close();
}
