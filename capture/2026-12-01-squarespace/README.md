# Capture: juliajohnson.biz on Squarespace, 2026-12-01

This is the source of truth for the rebuild. It holds every page of the live Squarespace site as it stood on Tue 12-01, about 9:15am PT.

- Full-page screenshots at 390px and 1280px are in `screens/` (JPEG, quality 72).
- The text, media and chrome inventory is `inventory.json`.

The site is password-protected. The password lives in the operator's mail and is never written here.

Images are listed by their Squarespace CDN URL without a query string, which serves the original upload (up to 8192px). Native videos are listed by their HLS base (`<base>playlist.m3u8`, with AES keys and signed segments). The 24 YouTube embeds are listed by URL.

## Pages (11)

| Path                            | What it is                                                                                                                                        |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                             | The 69-second "Julia Johnson Producing Reel" (native video), in a bone frame on charcoal.                                                          |
| `/about`                        | A photo (Julia and her dog on a green sofa); three serif headlines; accordions for Experience, Things I Love, Musings and Education.               |
| `/producing`                    | The eyebrow "Selected Case Studies & Franchises", a one-line intro, then a 2-up grid of 7 case studies, each a thumbnail and a title.              |
| `/nairobi`                      | A page for her dog. The Nairobi logomark, "books coming soon", and a 6-up grid of 30 portrait photos.                                              |
| `/producing/adidab`             | All Day I Dream About Ball: an intro, a 12-photo gallery, 5 native videos, a 23-video YouTube wall, credits.                                       |
| `/producing/mass-reveal-stream` | The NBA 2K Global Reveal Stream: a title, an intro, 1 YouTube video, 2 images, credits.                                                            |
| `/producing/nba-2k-mart`        | 2K Mart: 2 native videos, 11 images, and credits for 2 activations.                                                                               |
| `/producing/borderlands`        | Quit Earth / NYFW: 5 native videos, 19 images, and two credit blocks.                                                                             |
| `/producing/ho2k`               | NBA House of 2K: a long intro, 4 native videos, 9 images, credits.                                                                                |
| `/producing/amazon-mgm-studios` | "Creative Producer": a banner, a 4-item livestream carousel, a "television series" marquee, and a 2-column wall of 15 show key-art images.        |
| `/producing/wwe-2k`             | WWE 2K Franchise: an intro line and 8 native videos.                                                                                              |

Each case study ends in Previous / Next links, in the order of the Producing grid (`producing.case_study_order`).

## Chrome

- **Header:** the "Julia Johnson" wordmark on bone, with About, Producing, Nairobi and Email (a `mailto:`).
- **Footer:** forest green, the bone wordmark, and Instagram and LinkedIn icons. It has no text at all.

## Look

| Token    | Value     | Where                                                         |
| -------- | --------- | ------------------------------------------------------------- |
| charcoal | `#1E1D1B` | the page ground                                               |
| bone     | `#F5F1EA` | the header, the reel frame, and all text on charcoal          |
| forest   | `#2F5837` | the footer, the Producing intro band, and "books coming soon" |
| rust     | `#D4722F` | the accordion chevrons, carousel arrows                       |
| cyan     | `#8BE9EF` | a theme accent; not seen in use on any page                   |

- **Type:** Instrument Serif 400 for display (64px headlines, 34px case titles, 25px subheads) and Instrument Sans 500 for UI and body. The accordion labels are tracked caps. Archivo 500 also loads (the Squarespace UI). All are free Google fonts.
- **Logos:** wordmark PNGs in charcoal and bone (1500px and 1579px wide), and the Nairobi ear logomark.

## Tone

- Julia is a creative and experiential producer: big brand campaigns (2K, NBA, WWE, Borderlands, Amazon MGM) delivered end to end. In her words: "Upstream creative production strategy, downstream physical production execution - all to make rad things with good people."
- Her voice is confident, playful and personal: "Visionary & Doer.", "Mismatched socks", "Left side, strong side", "Life is Schrödinger's cat paradox".
- Her mood words: rad, good people, freedom chasing.
- The site is a portfolio and a calling card. Work first, then a person, then a dog. The palette is warm and filmic (charcoal, bone, forest, rust), with an editorial serif against a quiet sans.

## Mobile defects (390px, on Squarespace)

Nothing scrolls sideways: `scrollWidth` equals `clientWidth` on all 11 pages. The breakage is spacing and scale:

1. **About:** the photo shrinks to a 216×144 postage stamp, centred in dark gutters, above the headlines.
2. **Every page:** the footer is about 480px of empty green under the wordmark, and the social icons sit at its bottom edge.
3. **Producing:** the intro sits in about 200px of empty forest above and below one line of text.
4. **ADIDAB:** 11,889px tall. Every one of the 23 YouTube tiles stacks 1-up at full width.
5. **Nairobi:** a 2-up grid of thumbnails, about 150px wide, that nothing can open larger.
6. **Header:** a 141px wordmark with the burger at the far edge. The tap target is fine, but the bar is 64px of mostly empty bone.
