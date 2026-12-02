/** Her two themes, from the brand sheet. Night is the default: a visitor who
 *  has not chosen, or has no script, sees Night. Day is stored only when
 *  chosen. Nothing reads `prefers-color-scheme`: the site is dark by design
 *  (her work is film), so an operating system's light setting does not move
 *  a first visit to Day. */
export type Theme = "night" | "day";

/** The localStorage key. The head script in src/app.html reads the same key
 *  before first paint; tests/smoke/theme.spec.ts proves the two agree. */
export const THEME_KEY = "jj-theme";

/** The theme the page is showing now, from <html>. */
export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "day" ? "day" : "night";
}

/** Show `theme` and remember it. Storage can throw (private modes, blocked
 *  site data): the page still changes, it just is not remembered. */
export function setTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Not remembered; the choice still applies to this page.
  }
}
