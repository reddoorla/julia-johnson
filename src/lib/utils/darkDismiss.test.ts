import { describe, expect, it, vi } from "vitest";
import { darkDismiss } from "./darkDismiss";

describe("darkDismiss", () => {
  function setUp() {
    document.body.innerHTML = '<div data-dismiss id="dark"><video id="reel"></video></div>';
    const dark = document.getElementById("dark")!;
    const reel = document.getElementById("reel")!;
    const dismiss = vi.fn();
    const h = darkDismiss(dismiss);
    // A click goes to the nearest element holding both the press and the
    // release, as a browser sends it.
    const gesture = (down: Element, up: Element) => {
      h.onpointerdown({ target: down } as unknown as PointerEvent);
      h.onpointerup({ target: up } as unknown as PointerEvent);
      const target = down === up ? down : dark;
      h.onclick({ target } as unknown as MouseEvent);
    };
    return { dark, reel, dismiss, gesture };
  }

  it("dismisses on a press and a release both on the dark", () => {
    const { dark, dismiss, gesture } = setUp();
    gesture(dark, dark);
    expect(dismiss).toHaveBeenCalledTimes(1);
  });

  it("keeps it open when the press starts on the dark and ends on the video", () => {
    const { dark, reel, dismiss, gesture } = setUp();
    gesture(dark, reel);
    expect(dismiss).not.toHaveBeenCalled();
  });

  it("keeps it open when the press starts on the video and ends on the dark", () => {
    const { dark, reel, dismiss, gesture } = setUp();
    gesture(reel, dark);
    expect(dismiss).not.toHaveBeenCalled();
  });
});
