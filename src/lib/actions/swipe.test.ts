import { afterEach, describe, expect, it, vi } from "vitest";
import { swipe, SWIPE_MIN_PX } from "./swipe";

// jsdom has no PointerEvent constructor; a MouseEvent carrying the pointer
// fields is what the action reads.
function pointer(target: EventTarget, type: string, x: number, y = 0, extra: object = {}) {
  const e = new MouseEvent(type, { clientX: x, clientY: y, button: 0, bubbles: true });
  Object.assign(e, { pointerId: 1, isPrimary: true, pointerType: "touch", ...extra });
  target.dispatchEvent(e);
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

  it("settles a drag released off the node, so the next release cannot reuse its start", () => {
    const { cb } = mount();
    const outside = document.createElement("div");
    document.body.append(outside);
    pointer(node, "pointerdown", 400);
    pointer(outside, "pointerup", 390, 300); // mostly vertical: not a swipe
    pointer(outside, "pointerdown", 100); // a press that did not start on the node
    pointer(node, "pointerup", 300);
    expect(cb).not.toHaveBeenCalled();
    pointer(node, "pointerdown", 300);
    pointer(outside, "pointerup", 100);
    expect(cb.mock.calls).toEqual([["left"]]);
    outside.remove();
  });

  it("steps aside while the page is pinch-zoomed", () => {
    const vv = new EventTarget() as EventTarget & { scale: number };
    vv.scale = 2;
    const original = Object.getOwnPropertyDescriptor(window, "visualViewport");
    Object.defineProperty(window, "visualViewport", { configurable: true, value: vv });
    try {
      const { cb } = mount();
      expect(node.style.touchAction).toBe("");
      pointer(node, "pointerdown", 300);
      pointer(node, "pointerup", 100);
      expect(cb).not.toHaveBeenCalled();
      vv.scale = 1;
      vv.dispatchEvent(new Event("resize"));
      expect(node.style.touchAction).toBe("pan-y pinch-zoom");
      pointer(node, "pointerdown", 300);
      pointer(node, "pointerup", 100);
      expect(cb.mock.calls).toEqual([["left"]]);
    } finally {
      if (original) Object.defineProperty(window, "visualViewport", original);
      else delete (window as { visualViewport?: unknown }).visualViewport;
    }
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
