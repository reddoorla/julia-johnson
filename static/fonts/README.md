# Fonts

Her type spec (email of 2026-12-03): three families, self-hosted. The display
face she named was Finder; Inter Tight 900 replaced it on 2026-12-07, when she
liked it for her headlines and the operator chose it for the logo and the JJ
mark too, so Finder is not being bought. Archivo (weight 850, width 88%) was
the stand-in before that.

| File                                                 | Family                                                                            | Source                                                                                                                                                                                                                                      | Licence                                       |
| ---------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `jj-display.woff2`                                   | "JJ Display": the display face (logo, JJ mark, page titles, short project titles) | Inter Tight 3.004 by The Inter Project Authors, `@fontsource-variable/inter-tight` 5.3.1 (`inter-tight-latin-wght-normal.woff2`), cut to one static instance at `wght` 900 with fontTools' `instancer` and renamed "JJ Display Inter Tight" | SIL OFL 1.1, `OFL-jj-display-inter-tight.txt` |
| `space-grotesk-latin-wght-normal.woff2`              | Space Grotesk, variable 300 to 700                                                | `@fontsource-variable/space-grotesk` 5.3.1                                                                                                                                                                                                  | SIL OFL 1.1, `OFL-space-grotesk.txt`          |
| `plus-jakarta-sans-latin-wght-{normal,italic}.woff2` | Plus Jakarta Sans, variable 200 to 800                                            | `@fontsource-variable/plus-jakarta-sans` 5.3.1                                                                                                                                                                                              | SIL OFL 1.1, `OFL-plus-jakarta-sans.txt`      |

**Swapping the display face:** replace `jj-display.woff2` with the new face's
woff2 (one weight, registered as 800 in `src/app.css`) and replace its licence
file. Nothing else changes: the `@font-face` family "JJ Display", the
`--font-display` token, the preload in `src/app.html` and every `type-*`
utility stay as they are. Then re-run the JJ icon script below: the footer's
and the cover's JJ are live text and follow the swap, but the favicons are
outlines of this file and do not. After re-running it, bump the `?v=` on the
icon links in `src/app.html` and in `static/manifest.webmanifest`: browsers
cache a favicon apart from the page, and on 12-08 Julia's tab still showed
#7's mark two releases later.

The share card, `static/og-default.jpg` (the JJ over "JULIA JOHNSON", white
on black, 1200×630), is also drawn from this file and does not follow a swap
by itself. Re-make it with `node scripts/og-card.mjs`, which lays the text
out in Chromium with the logo's kerning and tracking and refuses to render if
the face fails to load, then bump the `?v=` on `DEFAULT_OG_IMAGE` in
`src/lib/seo.ts`: iMessage and other apps cache a link preview per URL. On
12-18 Julia's link preview still showed the 12-01 serif wordmark, because the
12-09 favicon swap missed the card.

One check after a swap: three caps are set from this cut's widths, so a wider
face could break her longest word at 390. `type-display` (`src/app.css`)
caps at `13.72cqi` because "BORDERLANDS" is 7.2728em wide here (100 / 7.2728
= 13.75; the Archivo cut was 7.2691, so the cap did not move).
`type-display-card` caps at `13.06cqi` because it also sets the case-study
section headers, and "PHOTOGRAPHY" ("NYFW Photography") is 7.6537em (100 /
7.6537 = 13.07; `DISPLAY_WORD_MAX` in `src/lib/utils/headerFace.ts` keeps
longer words out of it). About's `.headlines`
(`src/lib/slices/ProfileIntro/index.svelte`) caps at `14.4cqi` because
"EXPERIENTIAL" is 6.9094em (100 / 6.9094 = 14.47; Archivo's 7.0031 gave 14).
Widths are in capitals at −0.01em tracking with kerning, as Chromium lays them
out. Measure all three words in the new face and set each cap at or just under 100
divided by the word's width in em; the 360, 390 and 320 (24px) cases in
`tests/interaction/type-system.spec.ts` go red if a cap is too loose.

The cut was made with:

```py
# fontTools 4.61.1, brotli 1.2.0; npm pack @fontsource-variable/inter-tight@5.3.1
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
f = instancer.instantiateVariableFont(TTFont("inter-tight-latin-wght-normal.woff2"), {"wght": 900})
name = f["name"]
for nid in (1, 16): name.setName("JJ Display Inter Tight", nid, 3, 1, 0x409)
for nid in (2, 17): name.setName("Black", nid, 3, 1, 0x409)
name.setName("JJ Display Inter Tight Black", 4, 3, 1, 0x409)
name.setName("JJDisplayInterTight-Black", 6, 3, 1, 0x409)
f["OS/2"].usWeightClass = 800  # the weight src/app.css registers it at
f.flavor = "woff2"; f.save("jj-display.woff2")
```

No gate test names the face: a swap is a design change and must not turn
`pnpm test` red. The scaffold spec `tests/interaction/type-mark.spec.ts` goes
red on a face whose cover and footer numbers were not re-measured (it did on
the Archivo file put back), and the 360, 390 and 320 (24px) cases in
`tests/interaction/type-system.spec.ts` go red on a cap that is too loose.

The fallback stack in `--font-display` ("Arial Narrow", Impact) was chosen for
the Archivo cut and kept, unmeasured for Inter Tight: no machine with Arial
Narrow or Impact was at hand (the cloud container's fallback is its own system
sans). There, with the woff2 blocked, the swap to the loaded face reflows
/producing at 390 ("Amazon MGM Studios" is two lines in the fallback, one in
Inter Tight) and changes the logo's and the footer JJ's widths (#86 review,
round 2).

## The JJ mark and the favicons

The JJ mark is "JJ" in this face, in capitals, at the logo's −0.01em
tracking. In the footer and on the first-visit cover it is live text
(`type-mark` in `src/app.css`). The cover reads this file through a second
family, "JJ Mark", with `font-display: block`, so a slow connection shows the
cover's ground until the face arrives rather than "JJ" in a fallback font; it
names the same `src`, so replacing this file swaps it too. `block` holds only
while the file loads, so the cover also draws its mark only once the head
script (`src/lib/intro/first-visit-script.js`) has seen the face arrive and set
`html[data-mark-font]`: a blocked or missing file leaves the ground. The favicons must be images, so they are the
outline of the same two J's, made by the script below with fontTools 4.61.1,
brotli 1.2.0 and Pillow 13.0.0.post1. `favicon.svg` has no tile and switches its ink
with the colour scheme; the PNGs and `favicon.ico` (16, 32 and 48) are a white
JJ on the black tile (#1f1e1a), drawn by FreeType at 8× and scaled down, at
88% of the tile at 16px, 82% at 32 to 64px and 62% from 180px. At 16px, and
in `favicon.svg` (which a tab draws at 16px), the two J's sit 0.08em further
apart than the logo's tracking (`GAP16`), so they stay two letters. Save the
block at the end of this section as `jj-icons.py` and run it from the repo
root:

```sh
pip install fonttools==4.61.1 brotli==1.2.0 pillow==13.0.0
python3 jj-icons.py static/fonts/jj-display.woff2 static
```

It prints the pair's ink size in font units. Two numbers in the CSS come from
it, so a new face must be measured: the cover's mark is sized to the old
monogram's width by dividing by the pair's ink width in em (1.084 in this cut,
2220 of 2048 units; 1.075 in the Archivo cut,
`.intro-mark` in `src/lib/components/FirstVisitIntro.svelte`), and the
footer's leading of 0.73 makes its box the ink, which keeps its row at its old
height (`src/lib/components/Footer.svelte`). The box's top meets the J's top
when the leading is 2 × the J's top − the ascent + the descent's depth, in
font units: 2 × 1490 − 1984 + 494 = 1490 of 2048 here (0.7275em), so 0.73 is
about 5 units off (in the Archivo cut, 2 × 688 − 878 + 210 = 708 of 1000, and
0.7). `tests/interaction/type-mark.spec.ts` measures both against the loaded
face. Measure
the J's top and the face's ascent and descent again after a swap.

`jj-icons.py`:

```py
# Outlines "JJ" from the display face and makes the favicon set.
# Usage (from the repo root): python3 jj-icons.py static/fonts/jj-display.woff2 static
import io, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
from PIL import Image, ImageDraw, ImageFont

src, out = sys.argv[1], sys.argv[2]
TRACK = -0.01   # the logo's tracking, in em
# Extra space between the J's, in em, for the icons a tab draws at 16px (the
# SVG and the 16px PNG): Inter Tight's first J's stem and second J's hook
# blur together there at the logo's tracking (#86 review, rounds 1 and 2).
GAP16 = 0.08
INK_DARK = "#1f1e1a"
font = TTFont(src)
upm = font["head"].unitsPerEm
gs = font.getGlyphSet()
J = font.getBestCmap()[ord("J")]
adv = gs[J].width + TRACK * upm
# Two J's, y flipped to SVG's downward axis. The SVG's pair is GAP16 wider.
svg = SVGPathPen(gs)
bounds = BoundsPen(gs)
for i in range(2):
    gs[J].draw(TransformPen(svg, (1, 0, 0, -1, i * (adv + GAP16 * upm), 0)))
    gs[J].draw(TransformPen(bounds, (1, 0, 0, -1, i * adv, 0)))
x0, y0, x1, y1 = bounds.bounds
w, h = x1 - x0, y1 - y0
d = svg.getCommands()

def square_svg(pad, tile=None, ink=None):
    sw = w + GAP16 * upm                          # the SVG pair's width
    side = max(sw, h) * (1 + 2 * pad)
    vx, vy = x0 + sw / 2 - side / 2, y0 + h / 2 - side / 2
    head = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vx:.1f} {vy:.1f} {side:.1f} {side:.1f}"'
    if tile:
        return (head + f'><rect x="{vx:.1f}" y="{vy:.1f}" width="{side:.1f}" height="{side:.1f}" fill="{tile}"/>'
                f'<path fill="{ink}" d="{d}"/></svg>\n')
    # No tile: the ink follows the tab's colour scheme.
    return (head + ' role="img" aria-label="Julia Johnson"><style>path{fill:' + INK_DARK +
            '}@media (prefers-color-scheme:dark){path{fill:#ffffff}}</style>'
            f'<path d="{d}"/></svg>\n')

open(f"{out}/favicon.svg", "w").write(square_svg(0.02))

# PNGs: white JJ on a black tile, drawn by FreeType at 8x and scaled down.
ttf = io.BytesIO(); font.flavor = None; font.save(ttf)
def png(size, fill, gap=0.0):
    # gap: extra space between the J's, in em, for the smallest sizes, where
    # the first J's stem and the second J's hook otherwise blur together.
    S = size * 8
    img = Image.new("RGB", (S, S), INK_DARK)
    extra = gap * upm
    ww = w + extra
    scale = S * fill / max(ww, h)                 # px per font unit
    pil = ImageFont.truetype(io.BytesIO(ttf.getvalue()), size=round(scale * upm))
    asc = pil.getmetrics()[0]                    # FreeType draws from the ascender line
    left = (S - ww * scale) / 2 - x0 * scale
    top = (S - h * scale) / 2 - y0 * scale       # y0 is -capHeight-ish (SVG axis)
    dr = ImageDraw.Draw(img)
    for i in range(2):
        dr.text((left + i * (adv + extra) * scale, top - asc), "J", font=pil, fill="#ffffff")
    return img.resize((size, size), Image.LANCZOS)

for name, size, fill in [("favicon-16.png", 16, 0.88), ("favicon-32.png", 32, 0.82),
                         ("favicon.png", 64, 0.82), ("apple-touch-icon.png", 180, 0.62),
                         ("icon-192.png", 192, 0.62), ("icon-512.png", 512, 0.62)]:
    png(size, fill, GAP16 if size == 16 else 0.0).save(f"{out}/{name}")
ico = [png(s, 0.88 if s == 16 else 0.82, GAP16 if s == 16 else 0.0) for s in (16, 32, 48)]
ico[-1].save(f"{out}/favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)], append_images=ico[:-1])
print(f"JJ: {w:.0f} x {h:.0f} units, advance {adv:.0f}")
```
