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
 * The click a mouse swipe ends with is swallowed, so a drag across a viewer's
 * backdrop pages the photo instead of also closing the viewer.
 */
export type SwipeDirection = "left" | "right";

export const SWIPE_MIN_PX = 40;

export function swipe(node: HTMLElement, onswipe: (dir: SwipeDirection) => void) {
  let handler = onswipe;
  let start: { id: number; x: number; y: number } | null = null;
  const previousTouchAction = node.style.touchAction;
  node.style.touchAction = "pan-y pinch-zoom";

  function down(e: PointerEvent) {
    if (!e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
    start = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }
  function up(e: PointerEvent) {
    if (!start || e.pointerId !== start.id) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    start = null;
    if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) <= 1.5 * Math.abs(dy)) return;
    // Swallow the click this gesture ends in (mouse drags fire one), then
    // stop listening whether or not it came.
    const swallow = (c: MouseEvent) => {
      c.stopPropagation();
      c.preventDefault();
    };
    node.addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => node.removeEventListener("click", swallow, { capture: true }), 0);
    handler(dx < 0 ? "left" : "right");
  }
  function cancel() {
    start = null;
  }

  node.addEventListener("pointerdown", down);
  node.addEventListener("pointerup", up);
  node.addEventListener("pointercancel", cancel);
  return {
    update(next: (dir: SwipeDirection) => void) {
      handler = next;
    },
    destroy() {
      node.removeEventListener("pointerdown", down);
      node.removeEventListener("pointerup", up);
      node.removeEventListener("pointercancel", cancel);
      node.style.touchAction = previousTouchAction;
    },
  };
}
