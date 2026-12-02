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
 * still-opaque menu (round 1). `html[data-swap="whole"]` drops the names for
 * that one transition.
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
 * so a tap on a link in the (unchanging) nav was dropped for the length of the
 * swap, about 300ms (round 1; the old overlay let taps through). A press during
 * the swap ends it at once, and the click it makes, which arrives on <html>,
 * is handed to the control now under the pointer.
 */
export function letTapsThrough(transition: SwapTransition): void {
  let pressed = false;
  const onDown = () => {
    pressed = true;
    transition.skipTransition();
  };
  const onClick = (event: MouseEvent) => {
    if (!pressed) return;
    pressed = false;
    window.removeEventListener("click", onClick, true);
    if (event.target !== document.documentElement) return;
    const hit = document.elementFromPoint(event.clientX, event.clientY);
    const control = hit?.closest<HTMLElement>("a[href], button, summary, label");
    if (!control) return;
    event.preventDefault();
    event.stopPropagation();
    control.click();
  };
  window.addEventListener("pointerdown", onDown, true);
  window.addEventListener("click", onClick, true);
  void transition.finished.catch(ignore).then(() => {
    window.removeEventListener("pointerdown", onDown, true);
    // The click that ends a press comes after the skip has settled the
    // transition, so its listener stays a moment longer, unless it fired.
    setTimeout(() => window.removeEventListener("click", onClick, true), 1000);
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
