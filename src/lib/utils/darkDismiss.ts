/**
 * Close an overlay on a click on its dark ground, and only when both the press
 * and the release land on it. Mark the ground and any empty wrapper with
 * `data-dismiss`; spread the returned handlers on the overlay.
 *
 * A click goes to the nearest element holding both the press and the release,
 * so checking the click's target alone lets a slip off a photo's, a video's or
 * a button's edge, either way, arrive on a `data-dismiss` wrapper and close
 * the overlay (PhotoViewer, review rounds 1 and 2 of reddoorla/julia-johnson#10; FirstVisitIntro,
 * round 1 of reddoorla/julia-johnson#51, where a copy of this rule had lost the release check).
 */
export function darkDismiss(dismiss: () => void) {
  const onDark = (t: EventTarget | null) => t instanceof Element && t.hasAttribute("data-dismiss");
  let pressedOnDark = false;
  let releasedOnDark = false;
  return {
    onpointerdown(e: PointerEvent) {
      pressedOnDark = onDark(e.target);
    },
    onpointerup(e: PointerEvent) {
      releasedOnDark = onDark(e.target);
    },
    onclick(e: MouseEvent) {
      const both = pressedOnDark && releasedOnDark;
      pressedOnDark = releasedOnDark = false;
      if (both && onDark(e.target)) dismiss();
    },
  };
}
