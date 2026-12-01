import { afterEach, describe, expect, it } from "vitest";
import { lockScroll } from "./scrollLock";

describe("lockScroll", () => {
  afterEach(() => {
    document.body.style.overflow = "";
    document.body.style.paddingRight = "";
  });

  it("stops the body scrolling, and the undo puts back what was there", () => {
    document.body.style.overflow = "scroll";
    const undo = lockScroll();
    expect(document.body.style.overflow).toBe("hidden");
    undo();
    expect(document.body.style.overflow).toBe("scroll");
  });
});
