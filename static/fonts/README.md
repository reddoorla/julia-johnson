# Fonts

Her type spec (email of 2026-12-03): three families, self-hosted.

| File                                                 | Family                                                                   | Source                                                                                                                                                                                                                                                                                  | Licence                                   |
| ---------------------------------------------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `jj-display.woff2`                                   | "JJ Display": the display face (logo, page titles, short project titles) | **Stand-in for Finder** (Brandsemut), which Julia is licensing. Archivo by Omnibus Type, `@fontsource-variable/archivo` 5.3.1 (`archivo-latin-standard-normal.woff2`), cut to one static instance at `wght` 850, `wdth` 88 with fontTools' `instancer` and renamed "JJ Display Archivo" | SIL OFL 1.1, `OFL-jj-display-archivo.txt` |
| `space-grotesk-latin-wght-normal.woff2`              | Space Grotesk, variable 300 to 700                                       | `@fontsource-variable/space-grotesk` 5.3.1                                                                                                                                                                                                                                              | SIL OFL 1.1, `OFL-space-grotesk.txt`      |
| `plus-jakarta-sans-latin-wght-{normal,italic}.woff2` | Plus Jakarta Sans, variable 200 to 800                                   | `@fontsource-variable/plus-jakarta-sans` 5.3.1                                                                                                                                                                                                                                          | SIL OFL 1.1, `OFL-plus-jakarta-sans.txt`  |

**Swapping the display face:** replace `jj-display.woff2` with the new face's
woff2 (one weight, registered as 800 in `src/app.css`) and replace its licence
file. Nothing else changes: the `@font-face` family "JJ Display", the
`--font-display` token, the preload in `src/app.html` and every `type-*`
utility stay as they are.

One check after a swap: three caps are set from this cut's widths, so a wider
face could break her longest word at 390. `type-display` and
`type-display-card` (`src/app.css`) cap at `13.72cqi` because "BORDERLANDS"
is 7.27em wide here, and About's `.headlines`
(`src/lib/slices/ProfileIntro/index.svelte`) caps at `14cqi` because
"EXPERIENTIAL" is 7.0em. Measure both words in the new face and set each cap
to 100 divided by the word's width in em; the 360, 390 and 320 (24px) cases in
`tests/interaction/type-system.spec.ts` go red if a cap is too loose.

The cut was made with:

```py
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
f = instancer.instantiateVariableFont(TTFont("archivo-latin-standard-normal.woff2"), {"wght": 850, "wdth": 88})
# name IDs 1/16 "JJ Display Archivo", 2/17 "Heavy"; OS/2 usWeightClass 800
f.flavor = "woff2"; f.save("jj-display.woff2")
```
