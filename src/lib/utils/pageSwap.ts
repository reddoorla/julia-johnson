import { shouldIntercept, type NavigationLike } from "./preNavIntercept";

/**
 * The page swap: a quiet cross-fade of the page, run by the browser's View
 * Transitions API from the root layout's `onNavigate`.
 *
 * It replaces `TransitionOverlay`, which washed a full-screen black sheet over
 * every client navigation, nav and footer included (measured on staging at 390
 * and 1280: opaque for about 100ms, 570 to 750ms in all), so each page change
 * read as the whole site redrawing. Here the nav carries its own
 * `view-transition-name` (app.css), so it is snapshotted apart from the root
 * and never fades; the rest of the page, footer included, cross-fades. The
 * footer is not held: it moves between pages, and held it cut in and out at
 * its edges in one frame (review round 1).
 *
 * A swap that starts over a modal (the phone menu) fades the whole screen,
 * nav included: the menu covers the nav, and a held nav snapped on over the
 * still-opaque menu (julia-johnson#44 review, round 1). `html[data-swap="whole"]` drops the nav's name
 * for that one transition.
 *
 * Which navigations get it is `shouldIntercept`, the predicate the overlay used:
 * none under reduced motion (the swap is then instant), none on back/forward
 * (the browser's own gesture already animates there), none on a hash or query
 * change within a page, none on a navigation that unloads the page. A browser
 * without `startViewTransition` swaps instantly, which is also never a flash.
 */

/** What `onNavigate` hands its callback, as far as the swap needs it. */
export interface SwapNavigation extends NavigationLike {
  /** Resolves once the new page is in the DOM and SvelteKit has scrolled;
   *  rejects when a newer navigation supersedes this one. */
  complete: Promise<void>;
}

/** The part of a `ViewTransition` the swap uses. */
export interface SwapTransition {
  ready: Promise<void>;
  updateCallbackDone: Promise<void>;
  finished: Promise<void>;
  skipTransition(): void;
}

type StartViewTransition = (update: () => Promise<void>) => SwapTransition;

export interface SwapEnv {
  /** `document.startViewTransition`, bound, or undefined where unsupported. */
  startViewTransition?: StartViewTransition | undefined;
  reducedMotion: boolean;
  /** The swap starts over a modal (the phone menu): fade the whole screen. */
  wholeScreen?: boolean;
  /** Where `data-swap` is set for a whole-screen swap (the <html> element). */
  root?: HTMLElement | undefined;
  /** Lets a tap during the swap land (see `letTapsThrough`). */
  onTransition?: (transition: SwapTransition) => void;
}

const ignore = () => {};

/**
 * Starts the cross-fade for one navigation, or does nothing. Returns what
 * `onNavigate` should return: a promise that resolves once the browser has
 * snapshotted the outgoing page (SvelteKit then updates the DOM), or undefined
 * to let the navigation run untouched.
 *
 * The update callback waits for `navigation.complete`, so the incoming snapshot
 * is taken after the new route has rendered AND SvelteKit has reset the scroll:
 * the scroll jump happens inside the fade, never in front of it. A navigation
 * superseded mid-swap rejects `complete`; that is caught here, and so are the
 * transition's own promises, which reject with it (round 1: two or three
 * unhandled "navigation aborted" errors per superseded swap).
 */
export function crossFadePageSwap(
  navigation: SwapNavigation,
  env: SwapEnv,
): Promise<void> | undefined {
  const start = env.startViewTransition;
  if (!start) return undefined;
  if (!shouldIntercept(navigation, { reducedMotion: env.reducedMotion })) return undefined;
  const root = env.wholeScreen ? env.root : undefined;
  root?.setAttribute("data-swap", "whole");
  return new Promise<void>((resolve) => {
    const transition = start(async () => {
      resolve();
      await navigation.complete.catch(ignore);
    });
    transition.ready.catch(ignore);
    transition.updateCallbackDone.catch(ignore);
    void transition.finished.catch(ignore).then(() => root?.removeAttribute("data-swap"));
    env.onTransition?.(transition);
  });
}

/**
 * During a view transition the browser hit-tests the whole screen as <html>,
 * so a tap on a link in the held nav was dropped for the length of the swap,
 * about 300ms (julia-johnson#44 review, round 1; the old overlay let taps through). The nav is the one
 * thing that looks the same on both pages, so a plain press on it ends the
 * swap at once, and the click it makes, which arrives on <html>, is handed to
 * the nav's control under the pointer.
 *
 * Nothing else is handed on (julia-johnson#44 review, round 2). A press on the content would land on
 * whatever the incoming page has there, which the visitor has not seen, so it
 * is left alone, as is any press during a whole-screen swap. A modified or
 * non-primary press is left alone too: `.click()` cannot carry Ctrl or Shift,
 * so it would open in this tab what was meant for a new one. The listeners
 * go with the press's own release, however long it is held.
 */
export function letTapsThrough(
  transition: SwapTransition,
  doc: Document = document,
  win: Window = window,
): void {
  const root = doc.documentElement;
  const plain = (e: MouseEvent) =>
    e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey;
  const heldNav = () =>
    root.getAttribute("data-swap") === "whole" ? null : doc.querySelector("[data-swap-keep]");
  const over = (el: Element, e: MouseEvent) => {
    const r = el.getBoundingClientRect();
    return (
      e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
    );
  };

  let pressed = false;
  let settled = false;
  const remove = () => {
    win.removeEventListener("pointerdown", onDown, true);
    win.removeEventListener("pointerup", onUp, true);
    win.removeEventListener("pointercancel", onUp, true);
    win.removeEventListener("click", onClick, true);
  };
  function onDown(e: PointerEvent) {
    const nav = heldNav();
    if (!nav || !plain(e) || !over(nav, e)) return;
    pressed = true;
    transition.skipTransition();
  }
  function onUp() {
    // The click follows the release in the same task; look after it.
    setTimeout(() => {
      pressed = false;
      if (settled) remove();
    }, 0);
  }
  function onClick(e: MouseEvent) {
    if (!pressed) return;
    pressed = false;
    if (e.target !== root || !plain(e)) return;
    const control = doc
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest<HTMLElement>("[data-swap-keep] a[href], [data-swap-keep] button");
    if (!control) return;
    e.preventDefault();
    e.stopPropagation();
    control.click();
  }
  win.addEventListener("pointerdown", onDown, true);
  win.addEventListener("pointerup", onUp, true);
  win.addEventListener("pointercancel", onUp, true);
  win.addEventListener("click", onClick, true);
  void transition.finished.catch(ignore).then(() => {
    settled = true;
    if (!pressed) remove();
  });
}

/** The live environment, read per navigation (a Reduce Motion toggle applies to the next one). */
export function browserSwapEnv(reducedMotion: boolean): SwapEnv {
  const doc = typeof document === "undefined" ? undefined : document;
  const start =
    doc && typeof doc.startViewTransition === "function"
      ? (update: () => Promise<void>) => doc.startViewTransition(update) as SwapTransition
      : undefined;
  return {
    startViewTransition: start,
    reducedMotion,
    wholeScreen: !!doc?.querySelector('[aria-modal="true"]'),
    root: doc?.documentElement,
    onTransition: letTapsThrough,
  };
}
