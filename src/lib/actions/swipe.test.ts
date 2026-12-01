import { afterEach, describe, expect, it, vi } from "vitest";
import { swipe, SWIPE_MIN_PX } from "./swipe";

// jsdom has no PointerEvent constructor; a MouseEvent carrying the pointer
// fields is what the action reads.
function pointer(node: HTMLElement, type: string, x: number, y = 0, extra: object = {}) {
  const e = new MouseEvent(type, { clientX: x, clientY: y, button: 0, bubbles: true });
  Object.assign(e, { pointerId: 1, isPrimary: true, pointerType: "touch", ...extra });
  node.dispatchEvent(e);
}

describe("swipe action", () => {
  let node: HTMLElement;
  afterEach(() => node?.remove());
  const mount = () => {
    node = document.createElement("div");
    document.body.append(node);
    const cb = vi.fn();
    const action = swipe(node, cb);
    return { cb, action };
  };

  it("calls back 'left' for a leftward swipe and 'right' for a rightward one", () => {
    const { cb } = mount();
    pointer(node, "pointerdown", 200);
    pointer(node, "pointerup", 200 - SWIPE_MIN_PX - 1);
    pointer(node, "pointerdown", 100);
    pointer(node, "pointerup", 100 + SWIPE_MIN_PX + 1);
    expect(cb.mock.calls).toEqual([["left"], ["right"]]);
  });

  it("ignores a tap, a short drag and a mostly vertical one", () => {
    const { cb } = mount();
    pointer(node, "pointerdown", 100);
    pointer(node, "pointerup", 100);
    pointer(node, "pointerdown", 100);
    pointer(node, "pointerup", 100 + SWIPE_MIN_PX - 1);
    pointer(node, "pointerdown", 100, 0);
    pointer(node, "pointerup", 160, 200);
    expect(cb).not.toHaveBeenCalled();
  });

  it("forgets a gesture the browser cancelled", () => {
    const { cb } = mount();
    pointer(node, "pointerdown", 200);
    pointer(node, "pointercancel", 200);
    pointer(node, "pointerup", 50);
    expect(cb).not.toHaveBeenCalled();
  });

  it("swallows the click a swipe ends with, but not a later one", async () => {
    mount();
    const clicked = vi.fn();
    node.addEventListener("click", clicked);
    pointer(node, "pointerdown", 200);
    pointer(node, "pointerup", 50);
    node.click();
    expect(clicked).not.toHaveBeenCalled();
    await new Promise((r) => setTimeout(r, 0));
    node.click();
    expect(clicked).toHaveBeenCalledTimes(1);
  });

  it("leaves vertical panning to the browser, and restores touch-action on destroy", () => {
    const { action } = mount();
    expect(node.style.touchAction).toBe("pan-y pinch-zoom");
    action.destroy();
    expect(node.style.touchAction).toBe("");
  });
});
