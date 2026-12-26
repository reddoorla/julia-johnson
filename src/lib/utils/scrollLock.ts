/**
 * Stop the document scrolling behind an open overlay, and return the undo.
 *
 * `showModal()` puts a dialog in the top layer but does NOT stop the document
 * behind it scrolling. On a phone that reads as the overlay having closed,
 * because the page starts sliding past behind it.
 *
 * `overflow: hidden` on <body> (not documentElement, and not `position:
 * fixed`): body's overflow propagates to the viewport while html's is
 * `visible`, and unlike the position:fixed technique it neither loses the
 * scroll position nor changes the containing block for absolute descendants,
 * which matters because site headers in this template are fixed/absolute.
 *
 * Classic-scrollbar environments lose the scrollbar's width when the document
 * stops scrolling; it is paid back as padding so the page behind doesn't jump
 * sideways as the overlay opens. Where the root has `scrollbar-gutter:
 * stable` (app.css), the gutter stays reserved anyway, so nothing is paid:
 * padding there paid it twice and reflowed the page (round 4 of #10), and
 * releasing the gutter instead widened the viewport, so the fixed nav
 * stepped 15px right as the viewer faded in (round 5). A top-layer overlay
 * sized to the viewport then stops at the gutter on classic-scrollbar
 * desktops, and the top layer is clipped there, so it cannot be sized past
 * it (reddoorla/julia-johnson#13: the photo viewer was 1265px wide at 1280,
 * with a 15px strip of the page beside it). So the lock publishes the
 * gutter's width as `--scroll-lock-gutter` on <html> while it holds, for an
 * overlay to centre its content on the screen and keep clear of its own
 * scrollbar (PhotoViewer.svelte). It is re-measured on resize, since zoom
 * changes the gutter's width in CSS pixels.
 *
 * Call it from an `$effect` keyed on the overlay's `open` and return its
 * result, so Svelte undoes it on EVERY close path and on unmount. A lock that
 * outlives its overlay leaves the page permanently unscrollable, which is a
 * worse bug than the one being fixed. Shared by Modal.svelte and
 * PhotoViewer.svelte.
 */
export function lockScroll(): () => void {
  if (typeof document === "undefined") return () => {};
  if (holders++ === 0) release = hold();
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    if (--holders === 0) release();
  };
}

// The page is locked once, by the first holder, and given back by the last,
// in whatever order they let go: an inner overlay's release used to take the
// gutter's width from the outer one still open (#133).
let holders = 0;
let release = () => {};

/** Locks the page and returns what puts it back. */
function hold(): () => void {
  const body = document.body;
  const root = document.documentElement;
  const previousOverflow = body.style.overflow;
  const previousPaddingRight = body.style.paddingRight;
  const reserved = getComputedStyle(root).scrollbarGutter?.includes("stable");
  const gutter = reserved ? 0 : window.innerWidth - root.clientWidth;
  body.style.overflow = "hidden";
  if (gutter > 0) body.style.paddingRight = `${gutter}px`;
  // Where the gutter is reserved, its width is the window's less the root's
  // box (the root's clientWidth reads the whole window once nothing scrolls).
  // No layout (jsdom) reads 0 for the box, and publishes no gutter.
  const publish = () => {
    const box = root.getBoundingClientRect().width;
    const width = box > 0 ? Math.max(0, window.innerWidth - box) : 0;
    root.style.setProperty(GUTTER_VAR, `${width}px`);
  };
  if (reserved) {
    publish();
    window.addEventListener("resize", publish);
  }
  return () => {
    body.style.overflow = previousOverflow;
    body.style.paddingRight = previousPaddingRight;
    if (reserved) {
      window.removeEventListener("resize", publish);
      root.style.removeProperty(GUTTER_VAR);
    }
  };
}

/** The custom property the lock publishes the reserved gutter's width in. */
export const GUTTER_VAR = "--scroll-lock-gutter";
