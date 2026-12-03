# The logotype's weight (Erik's note, 2026-12-03)

Erik, `#website-maintenance`, 6:32am PT Thu 12-03: "I like the JJ logo and then how it leads into the Julia Johnson logo type at the top of her website, but I'd prefer if the weight of the letters was all consistent in the logo type."

The nav's "Julia Johnson" is her own artwork, a PNG (`static/brand/julia-johnson-wordmark-on-light.png`), not live text, so the home directions leave it as it is. Measured on the 1501×462 file, the two capital J's stems are 33 to 34px wide (32px across the stroke, which leans about 13°), against 20 to 21px for every lowercase stem: the J's are about 1.6 times as heavy.

`static/brand/julia-johnson-wordmark-even-weight-on-light.png` is one variant with the J stems thinned to 21px, the lowercase weight. Nothing else is changed: the top serifs, the hooks and the ball terminals are hers. It was made by `even-weight.py` here (each row of each J stem, at 4× resolution, loses its solid middle until the run is 21px, easing in under the serif and out into the hook), so it is a measured edit, not a redraw. A type designer's redraw would be smoother where the stem turns into the hook.

`original-above-even-weight-below.png` shows the two. Which one ships is the operator's; shipping the variant is one line in `src/lib/site-config.json` (`nav.logo.url`).
