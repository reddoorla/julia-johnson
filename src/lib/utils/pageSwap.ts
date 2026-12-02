import { shouldIntercept, type NavigationLike } from "./preNavIntercept";

/**
 * The page swap: a quiet cross-fade of the page's content, run by the browser's
 * View Transitions API from the root layout's `onNavigate`.
 *
 * It replaces `TransitionOverlay`, which washed a full-screen black sheet over
 * every client navigation, nav and footer included (measured on staging at 390
 * and 1280: opaque for about 100ms, 570 to 750ms in all), so each page change
 * read as the whole site redrawing. Here the nav and the footer carry their own
 * `view-transition-name` (app.css), so they are snapshotted apart from the root
 * and never fade; only what is left, the content, cross-fades.
 *
 * Which navigations get it is `shouldIntercept`, the predicate the overlay used:
 * none under reduced motion (the swap is then instant), none on back/forward
 * (the browser's own gesture already animates there), none on a hash or query
 * change within a page, none on a navigation that unloads the page. A browser
 * without `startViewTransition` swaps instantly, which is also never a flash.
 */

/** What `onNavigate` hands its callback, as far as the swap needs it. */
export interface SwapNavigation extends NavigationLike {
  /** Resolves once the new page is in the DOM and SvelteKit has scrolled. */
  complete: Promise<void>;
}

type StartViewTransition = (update: () => Promise<void>) => unknown;

export interface SwapEnv {
  /** `document.startViewTransition`, bound, or undefined where unsupported. */
  startViewTransition?: StartViewTransition | undefined;
  reducedMotion: boolean;
}

/**
 * Starts the cross-fade for one navigation, or does nothing. Returns what
 * `onNavigate` should return: a promise that resolves once the browser has
 * snapshotted the outgoing page (SvelteKit then updates the DOM), or undefined
 * to let the navigation run untouched.
 *
 * The update callback waits for `navigation.complete`, so the incoming snapshot
 * is taken after the new route has rendered AND SvelteKit has reset the scroll:
 * the scroll jump happens inside the fade, never in front of it.
 */
export function crossFadePageSwap(
  navigation: SwapNavigation,
  env: SwapEnv,
): Promise<void> | undefined {
  const start = env.startViewTransition;
  if (!start) return undefined;
  if (!shouldIntercept(navigation, { reducedMotion: env.reducedMotion })) return undefined;
  return new Promise<void>((resolve) => {
    start(async () => {
      resolve();
      await navigation.complete;
    });
  });
}

/** The live environment, read per navigation (a Reduce Motion toggle applies to the next one). */
export function browserSwapEnv(reducedMotion: boolean): SwapEnv {
  const doc = typeof document === "undefined" ? undefined : document;
  const start =
    doc && typeof doc.startViewTransition === "function"
      ? (update: () => Promise<void>) => doc.startViewTransition(update)
      : undefined;
  return { startViewTransition: start, reducedMotion };
}
