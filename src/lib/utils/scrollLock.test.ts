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

  it("pays a classic scrollbar's width back as padding when the gutter is not reserved", () => {
    vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(
      window.innerWidth - 15,
    );
    const undo = lockScroll();
    expect(document.body.style.paddingRight).toBe("15px");
    undo();
    expect(document.body.style.paddingRight).toBe("");
  });

  it("changes nothing but overflow where the root reserves a stable gutter: the page behind never moves", () => {
    vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(
      window.innerWidth - 15,
    );
    const real = window.getComputedStyle.bind(window);
    vi.spyOn(window, "getComputedStyle").mockImplementation((el, pseudo) =>
      el === document.documentElement
        ? ({ scrollbarGutter: "stable" } as CSSStyleDeclaration)
        : real(el, pseudo),
    );
    document.documentElement.style.scrollbarGutter = "stable";
    const undo = lockScroll();
    expect(document.body.style.overflow).toBe("hidden");
    expect(document.body.style.paddingRight).toBe("");
    expect(document.documentElement.style.scrollbarGutter).toBe("stable");
    undo();
  });
});
