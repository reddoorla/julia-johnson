/**
 * Her title rule (type spec, handoff note 2): a title under about 20
 * characters is set in the display face, in capitals; a longer one in Space
 * Grotesk SemiBold. "2K MART" and "QUIT EARTH" read as marks in the heavy
 * face; "NBA 2K Global Mass Reveal" would run to three lines of capitals on a
 * phone, so it takes the heading face instead.
 *
 * Decided by character count in code, not a CMS toggle: the Prismic title is
 * one key text field per case study, and a per-document toggle would be a new
 * model field for a rule the count already gives.
 */
export const DISPLAY_TITLE_MAX = 20;

/** True when `title` is short enough for the display face. Counts code
 *  points, so an accented letter or an emoji is one character. */
export function isDisplayTitle(title: string): boolean {
  return [...title.trim()].length < DISPLAY_TITLE_MAX;
}
