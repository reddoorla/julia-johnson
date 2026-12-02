/** Her two themes, from the brand sheet. Night is the default: a visitor who
 *  has not chosen, or has no script, sees Night. A choice is stored only once
 *  a visitor makes one. Nothing reads `prefers-color-scheme`: the site is dark
 *  by design (her work is film), so an operating system's light setting does
 *  not move a first visit to Day. */
export type Theme = "night" | "day";

/** The localStorage key. The head script in src/app.html reads the same key
 *  before first paint; tests/smoke/theme.spec.ts proves the two agree. */
export const THEME_KEY = "jj-theme";

/** The one record of the theme every toggle reads, so the bar's and the
 *  menu's never disagree (round 1: the bar's, mounted but hidden below lg,
 *  kept Night after the menu's chose Day). Night on the server; `syncTheme`
 *  reads <html> once in the browser. */
export const themeState = $state({ day: false });

/** The theme the page is showing now, from <html>. */
export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "day" ? "day" : "night";
}

/** Show `theme` without storing it. */
function apply(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  themeState.day = theme === "day";
}

/** Show `theme` and remember it. Storage can throw (private modes, blocked
 *  site data): the page still changes, it just is not remembered. */
export function setTheme(theme: Theme): void {
  apply(theme);
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Not remembered; the choice still applies to this page.
  }
}

/** Read <html> into `themeState`, and follow a choice made in another tab.
 *  Returns the listener's cleanup. */
export function syncTheme(): () => void {
  themeState.day = currentTheme() === "day";
  const onStorage = (event: StorageEvent) => {
    // A null key is localStorage.clear(): the choice is gone, so Night.
    if (event.key === THEME_KEY || event.key === null)
      apply(event.newValue === "day" ? "day" : "night");
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}
