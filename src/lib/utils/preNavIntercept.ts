import type { BeforeNavigate } from "$app/navigation";

/**
 * Structural subset of SvelteKit's `BeforeNavigate` — enough for the
 * intercept decision, and cheap for tests to fabricate. A real
 * `BeforeNavigate` is assignable to it.
 */
export interface NavigationLike {
  type: BeforeNavigate["type"];
  willUnload: boolean;
  from: { url: URL } | null;
  to: { url: URL; route: { id: string | null } } | null;
}

export interface PreNavState {
  /** href of a navigation this component already deferred and re-issued. */
  pendingHref?: string | undefined;
  /** When true, never intercept — no overlay and no artificial delay. */
  reducedMotion?: boolean;
}

/** A pathname without its trailing slash; the root stays `/`. */
const trimSlash = (pathname: string) => pathname.replace(/(.)\/+$/, "$1");

/**
 * Whether two pathnames name the same page: `/about` and `/about/` do
 * (julia-johnson#47). The nav's current-page mark and its menu's "this link
 * goes nowhere new" both ask this, as the page swap does below.
 */
export function samePath(a: string, b: string): boolean {
  return trimSlash(a) === trimSlash(b);
}

/**
 * Whether `pathname` is a page under `section` (`/producing/ho2k` under
 * `/producing`), not the section itself and not a page that only shares its
 * prefix (`/producingx`).
 */
export function underPath(pathname: string, section: string): boolean {
  const s = trimSlash(section);
  return s !== "/" && trimSlash(pathname).startsWith(`${s}/`);
}

/**
 * Decides whether `PreNavTransition` should cancel a navigation and re-issue
 * it after the fade. Everything the browser (or SvelteKit) handles better on
 * its own is let through untouched:
 *
 * - reduced motion: the fade is pure decoration, so the delay goes too.
 * - popstate: cancelling back/forward and re-issuing via `goto` would push a
 *   NEW history entry, trapping the user ahead of a growing stack — the back
 *   button must stay native.
 * - unloading navigations: cancel() there triggers the browser's
 *   "leave site?" dialog.
 * - external / unmatched URLs (no route id): full page load, nothing to fade.
 * - same-pathname navs (hash links, query-only changes, and a trailing slash:
 *   `/about` and `/about/` are one page, julia-johnson#47): no page change to
 *   mask.
 * - our own deferred goto arriving at its target: intercepting again would
 *   loop forever.
 */
export function shouldIntercept(nav: NavigationLike, state: PreNavState = {}): boolean {
  if (state.reducedMotion) return false;
  if (nav.willUnload || nav.type === "popstate") return false;
  if (!nav.to?.route.id) return false;
  if (nav.from && samePath(nav.to.url.pathname, nav.from.url.pathname)) return false;
  if (state.pendingHref === nav.to.url.href) return false;
  return true;
}
