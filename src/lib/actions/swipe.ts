/**
 * Horizontal swipe on touch, pen or mouse, as a Svelte action:
 * `use:swipe={(dir) => …}` calls back with "left" or "right".
 *
 * Lifted in spirit from reddoor-website's `createSwipeAction` (Slideshow), but
 * on plain Pointer Events, so the site takes no gesture dependency. A swipe is
 * at least `SWIPE_MIN_PX` sideways and mostly sideways (|dx| > 1.5·|dy|), so a
 * vertical scroll or a tap never counts. `touch-action: pan-y pinch-zoom`
 * leaves vertical panning and zoom to the browser while handing horizontal
 * movement to us; without it the browser claims the gesture and sends
 * `pointercancel` instead of `pointerup`.
 *
 * - The gesture starts on the node but is settled at window level, so a drag
 *   released outside the node (over a header, off the window) still ends.
 *   Settling it on the node alone left the start behind, and the next release
 *   on the node measured from it: a phantom swipe (review round 1). Pointer
 *   capture is not used, because it retargets the click to the node.
 * - The click a swipe ends in is swallowed at window level, wherever it lands,
 *   so a drag across a viewer's backdrop pages the photo instead of closing it.
 * - While the page is pinch-zoomed (visualViewport.scale > 1) the action steps
 *   aside: touch-action goes back to the browser so one finger pans the
 *   enlarged photo, and no swipe fires.
 */
export type SwipeDirection = "left" | "right";

export const SWIPE_MIN_PX = 40;
const SWIPE_TOUCH_ACTION = "pan-y pinch-zoom";

export function swipe(node: HTMLElement, onswipe: (dir: SwipeDirection) => void) {
  let handler = onswipe;
  let start: { id: number; x: number; y: number } | null = null;
  let swallowing: ((c: MouseEvent) => void) | null = null;
  const previousTouchAction = node.style.touchAction;
  const vv = typeof window !== "undefined" ? window.visualViewport : null;
  const zoomed = () => (vv?.scale ?? 1) > 1.01;
  const syncTouchAction = () => {
    node.style.touchAction = zoomed() ? previousTouchAction : SWIPE_TOUCH_ACTION;
  };
  syncTouchAction();
  vv?.addEventListener("resize", syncTouchAction);

  function settle() {
    start = null;
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", settle);
  }
  // The swallow ends at the next press as well as on its timer: when a
  // swipe removes the element pressed (a {#key} swaps the photo), no click
  // comes, and an input task can beat the timer to it (review round 2).
  function stopSwallowing() {
    if (swallowing) window.removeEventListener("click", swallowing, { capture: true });
    swallowing = null;
  }
  function down(e: PointerEvent) {
    stopSwallowing();
    if (!e.isPrimary || (e.pointerType === "mouse" && e.button !== 0) || zoomed()) return;
    settle();
    start = { id: e.pointerId, x: e.clientX, y: e.clientY };
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", settle);
  }
  function up(e: PointerEvent) {
    if (!start || e.pointerId !== start.id) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    settle();
    if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) <= 1.5 * Math.abs(dy)) return;
    // Swallow the click this gesture ends in (mouse drags fire one, on the
    // nearest common ancestor of press and release), then stop listening
    // whether or not it came.
    const swallow = (c: MouseEvent) => {
      c.stopPropagation();
      c.preventDefault();
      stopSwallowing();
    };
    stopSwallowing();
    swallowing = swallow;
    window.addEventListener("click", swallow, { capture: true });
    setTimeout(() => swallowing === swallow && stopSwallowing(), 0);
    handler(dx < 0 ? "left" : "right");
  }

  node.addEventListener("pointerdown", down);
  return {
    update(next: (dir: SwipeDirection) => void) {
      handler = next;
    },
    destroy() {
      settle();
      stopSwallowing();
      node.removeEventListener("pointerdown", down);
      vv?.removeEventListener("resize", syncTouchAction);
      node.style.touchAction = previousTouchAction;
    },
  };
}
