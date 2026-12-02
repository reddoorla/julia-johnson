// @ts-check
// The first-visit intro's decision, made in <head> before the first paint.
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
// The CSP (sveltekit.config.js) allows this script by its sha256, computed from
// FIRST_VISIT_SCRIPT itself, so the text and its hash cannot drift apart.

/** localStorage key that remembers the intro was shown in this browser. */
export const INTRO_SEEN_KEY = "jj-intro-seen";

/** How long the pre-paint cover waits for the app before lifting itself. */
export const INTRO_FAILSAFE_MS = 6000;

/** The inline script's source. `try`: localStorage throws where site data is blocked. */
export const FIRST_VISIT_SCRIPT =
  "(function(){try{var d=document.documentElement;" +
  `if(location.pathname!=="/"||localStorage.getItem("${INTRO_SEEN_KEY}"))return;` +
  'd.setAttribute("data-intro","");' +
  'setTimeout(function(){if(d.getAttribute("data-intro")==="")d.removeAttribute("data-intro")},' +
  `${INTRO_FAILSAFE_MS})` +
  "}catch(e){}})()";

/** Where hooks.server.ts puts the script in app.html: a comment, so a page that
 *  skips the hook shows nothing. */
export const FIRST_VISIT_PLACEHOLDER = "<!-- first-visit-intro -->";
