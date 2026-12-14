/**
 * The first-visit intro's pre-paint decision: the inline <head> script, its
 * storage key and its states, for FirstVisitIntro.svelte, hooks.server.ts and
 * the CSP's hash.
 */
// @ts-check
//
// The intro (FirstVisitIntro.svelte) covers the home page with the JJ mark and
// then opens her reel in a lightbox. Decided after hydration, the visitor would
// see the home page paint, then the cover arrive over it: a flash. So this
// script, injected into <head> by hooks.server.ts, sets `html[data-intro]`
// before anything paints, and only when the page the visitor lands on is the
// home page and this browser has not seen the intro. CSS shows the
// server-rendered cover for that attribute alone.
//
// Without JavaScript the script never runs: no attribute, no cover, the site
// as it is. If the app's own bundle never arrives to take the cover over, the
// timer lifts it after INTRO_FAILSAFE_MS, so a broken bundle cannot leave the
// home page covered. The component takes over by changing the attribute's
// value, which the timer leaves alone.
//
// The cover's JJ is text in "JJ Mark" (app.css), the display face with
// font-display: block, so a slow face shows the cover's empty ground, not a
// fallback "JJ". But `block` holds only while the face is loading: once the
// load fails (the file blocked or missing), the browser draws the fallback at
// once. So this script also asks for the face and sets MARK_FONT_ATTR when it
// has arrived, and the cover shows its mark only then (FirstVisitIntro.svelte).
// It fails closed: a face that errors, or is not declared, leaves the cover's
// ground, then the reel (#82 review, round 2; the operator, 2026-12-07). The
// script runs after the head's stylesheets, so "JJ Mark" is declared by then.
//
// The CSP (sveltekit.config.js) allows this script by its sha256, computed from
// FIRST_VISIT_SCRIPT itself, so the text and its hash cannot drift apart.

/** localStorage key that remembers the intro was shown in this browser. */
export const INTRO_SEEN_KEY = "jj-intro-seen";

/** The attribute on <html> that shows the cover. */
export const INTRO_ATTR = "data-intro";

/** Its values: set by the head script; the app has taken over and shows the
 *  mark; the lightbox is in and the cover can go; the lightbox is fading out. */
export const INTRO_STATE = /** @type {const} */ ({
  marked: "",
  mark: "mark",
  reel: "reel",
  closing: "closing",
});

/** The attribute on <html> that says the cover's face has loaded. Not
 *  `data-jj-mark`: that names the mark itself, in the cover and the tests. */
export const MARK_FONT_ATTR = "data-mark-font";

/** The family the cover's mark is set in (declared in app.css). */
export const MARK_FAMILY = "JJ Mark";

/** The face the cover's mark is set in, as document.fonts.load takes it. A
 *  px size, so no engine has to resolve a relative unit here (#84). */
export const MARK_FONT = `800 16px "${MARK_FAMILY}"`;

/** How long the pre-paint cover waits for the app before lifting itself. */
export const INTRO_FAILSAFE_MS = 6000;

/** The inline script's source. `try`: localStorage throws where site data is blocked. */
export const FIRST_VISIT_SCRIPT =
  "(function(){try{var d=document.documentElement;" +
  `if(location.pathname!=="/"||localStorage.getItem("${INTRO_SEEN_KEY}"))return;` +
  `d.setAttribute("${INTRO_ATTR}","${INTRO_STATE.marked}");` +
  `setTimeout(function(){if(d.getAttribute("${INTRO_ATTR}")==="${INTRO_STATE.marked}")d.removeAttribute("${INTRO_ATTR}")},` +
  `${INTRO_FAILSAFE_MS});` +
  // After the failsafe, and only where document.fonts exists: a throw here
  // must never leave the cover without its timer. Opened by a face that has
  // loaded, not by any face returned (#82 review, round 3).
  `if(document.fonts)document.fonts.load(${JSON.stringify(MARK_FONT)}).then(function(l){for(var i=0;i<l.length;i++)if(l[i].status==="loaded")return d.setAttribute("${MARK_FONT_ATTR}","")},function(){})` +
  "}catch(e){}})()";

/** Where hooks.server.ts puts the script in app.html: a comment, so a page that
 *  skips the hook shows nothing. */
export const FIRST_VISIT_PLACEHOLDER = "<!-- first-visit-intro -->";
