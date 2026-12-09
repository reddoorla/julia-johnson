/**
 * Her section headers take the display face (Julia, 2026-12-08: "consistency
 * of headers to the big all caps header font"), at the card step (28 to
 * 36px), so a header inside a case study reads like the project titles above
 * it. A header that is a sentence rather than a name stays in Space Grotesk:
 * House of 2K's 157-character banner would set as eight lines of capitals on
 * a phone, and its 59-character one as four.
 *
 * The longest header that still reads as a name is "2K Mart - Miami, GTA
 * Release Night", 34 characters: two lines at 390, one from 768 up.
 *
 * A caller gives the heading two things. First, `aria-label` set to the text as
 * written, because Chrome puts text-transform capitals into a name taken from
 * content (julia-johnson#36). Second, an `@container` around it, so the
 * step's column cap reads the slice's column, not the screen.
 */
export const DISPLAY_HEADER_MAX = 40;

/** The `type-*` role for a section header. Counts code points. */
export function headerClass(text: string): "type-display-card" | "type-banner" {
  return [...text.trim()].length <= DISPLAY_HEADER_MAX ? "type-display-card" : "type-banner";
}
