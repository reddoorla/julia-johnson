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
 * sideways as the overlay opens. app.css sets `scrollbar-gutter: stable` on
 * <html>, which keeps the gutter reserved even then: the padding was paid
 * twice, and a full-screen overlay stopped 15px short of the right edge
 * (review round 4 of #10). So the gutter is released while locked
 * (`scrollbar-gutter: auto`) and the padding alone stands in for it.
 *
 * Call it from an `$effect` keyed on the overlay's `open` and return its
 * result, so Svelte undoes it on EVERY close path and on unmount. A lock that
 * outlives its overlay leaves the page permanently unscrollable, which is a
 * worse bug than the one being fixed. Shared by Modal.svelte and
 * PhotoViewer.svelte.
 */
export function lockScroll(): () => void {
  if (typeof document === "undefined") return () => {};
  const body = document.body;
  const root = document.documentElement;
  const previousOverflow = body.style.overflow;
  const previousPaddingRight = body.style.paddingRight;
  const previousGutter = root.style.scrollbarGutter;
  const gutter = window.innerWidth - root.clientWidth;
  root.style.scrollbarGutter = "auto";
  body.style.overflow = "hidden";
  if (gutter > 0) body.style.paddingRight = `${gutter}px`;
  return () => {
    root.style.scrollbarGutter = previousGutter;
    body.style.overflow = previousOverflow;
    body.style.paddingRight = previousPaddingRight;
  };
}
