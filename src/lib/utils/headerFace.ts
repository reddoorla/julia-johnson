/**
 * Her section headers take the display face (Julia, 2026-12-08: "consistency
 * of headers to the big all caps header font"), at the card step (28 to
 * 36px), so a header inside a case study reads like the project titles above
 * it. A title block's header that is a sentence rather than a name stays in
 * Space Grotesk: House of 2K's 157-character banner would set as eight lines
 * of capitals on a phone. A grid's sentence heading (its 59-character
 * "Broadcast commercial spots, …") is intermediary copy instead, in the body
 * face like a title block's text (`gridHeaderClass`, 2026-12-10).
 *
 * The longest header that still reads as a name is "2K Mart - Miami, GTA
 * Release Night", 34 characters: two lines at 390, one from 768 up.
 *
 * A word longer than DISPLAY_WORD_MAX also keeps a header in Space Grotesk.
 * The card step's column cap (13.06cqi, app.css) is sized to "PHOTOGRAPHY",
 * 11 letters and 7.6537em in capitals. A longer word, such as
 * "CINEMATOGRAPHY" (9.42em), would run off a 280px column at a 24px default,
 * and capitals never break inside a word. Letters only approximate width:
 * "DOCUMENTARY", also 11, is 7.71em and 2px over in that one case.
 *
 * A caller gives the heading two things. First, `aria-label` set to the text
 * as written, because Chrome puts text-transform capitals into a name taken
 * from content (julia-johnson#36). Second, an `@container` around it, so the
 * step's column cap reads the slice's column, not the screen.
 */
export const DISPLAY_HEADER_MAX = 40;
export const DISPLAY_WORD_MAX = 11;

/** True when `text` reads as a name, short enough for display capitals.
 *  Counts code points, so an accented letter or an emoji is one character. */
export function isDisplayHeader(text: string): boolean {
  const t = text.trim();
  return (
    [...t].length <= DISPLAY_HEADER_MAX &&
    t.split(/\s+/).every((w) => [...w].length <= DISPLAY_WORD_MAX)
  );
}

/** The `type-*` role for a section header. */
export function headerClass(text: string): "type-display-card" | "type-banner" {
  return isDisplayHeader(text) ? "type-display-card" : "type-banner";
}

/** The role for intermediary copy: a title block's text, and a grid heading
 *  that reads as a sentence. One name, so the two cannot drift apart. */
export const INTRO_CLASS = "type-intro";

/**
 * A heading above a photo or video grid. A name ("NYFW Photography") is a
 * section header and takes the display capitals, as `headerClass` gives it. A
 * sentence ("Broadcast commercial spots, Event content, & Talent led BTS") is
 * the line that introduces the work below it, the same kind of line as a
 * title block's text on 2K Mart and WWE, so it sets as that text does, in the
 * body face (Julia, 2026-12-10, on House of 2K: "the 'broadcast commercial
 * etc' font seems different than for example 2K Mart tab where there is
 * intermediary copy too"). A title block's own heading keeps `headerClass`:
 * there a sentence is a manifesto (House of 2K's), set as a banner.
 */
export function gridHeaderClass(text: string): ReturnType<typeof headerClass> | typeof INTRO_CLASS {
  return isGridIntro(text) ? INTRO_CLASS : headerClass(text);
}

/** True when a grid heading is a sentence: longer than a name can be. A name
 *  with one long word ("Cinematography") is still a header, in Space Grotesk
 *  as `headerClass` sets it, not intermediary copy. */
export function isGridIntro(text: string): boolean {
  return [...text.trim()].length > DISPLAY_HEADER_MAX;
}
