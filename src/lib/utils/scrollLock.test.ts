import { afterEach, describe, expect, it, vi } from "vitest";
import { lockScroll } from "./scrollLock";

describe("lockScroll", () => {
  afterEach(() => {
    document.body.style.overflow = "";
    document.body.style.paddingRight = "";
    document.documentElement.style.scrollbarGutter = "";
    vi.restoreAllMocks();
  });

  it("stops the body scrolling, and the undo puts back what was there", () => {
    document.body.style.overflow = "scroll";
    const undo = lockScroll();
    expect(document.body.style.overflow).toBe("hidden");
    undo();
    expect(document.body.style.overflow).toBe("scroll");
  });

  it("pays a classic scrollbar's width back once: padding on the body, the reserved gutter released", () => {
    vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(
      window.innerWidth - 15,
    );
    document.documentElement.style.scrollbarGutter = "stable";
    const undo = lockScroll();
    expect(document.body.style.paddingRight).toBe("15px");
    expect(document.documentElement.style.scrollbarGutter).toBe("auto");
    undo();
    expect(document.body.style.paddingRight).toBe("");
    expect(document.documentElement.style.scrollbarGutter).toBe("stable");
  });
});
