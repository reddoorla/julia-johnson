import { afterEach, describe, expect, it, vi } from "vitest";
import { GUTTER_VAR, lockScroll } from "./scrollLock";

describe("lockScroll", () => {
  afterEach(() => {
    document.body.style.overflow = "";
    document.body.style.paddingRight = "";
    document.documentElement.style.scrollbarGutter = "";
    document.documentElement.style.removeProperty(GUTTER_VAR);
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

  // reddoorla/julia-johnson#13: with the gutter kept, a full-screen overlay
  // stopped 15px short of the screen's edge. The lock says how far it is to
  // the edge, so the overlay can reach it without the viewport changing.
  it("publishes a reserved gutter's width while it holds, and takes it back on undo", () => {
    const real = window.getComputedStyle.bind(window);
    vi.spyOn(window, "getComputedStyle").mockImplementation((el, pseudo) =>
      el === document.documentElement
        ? ({ scrollbarGutter: "stable" } as CSSStyleDeclaration)
        : real(el, pseudo),
    );
    vi.spyOn(document.documentElement, "getBoundingClientRect").mockReturnValue({
      width: window.innerWidth - 15,
    } as DOMRect);
    const undo = lockScroll();
    expect(document.documentElement.style.getPropertyValue(GUTTER_VAR)).toBe("15px");
    undo();
    expect(document.documentElement.style.getPropertyValue(GUTTER_VAR)).toBe("");
  });

  // reddoorla/julia-johnson#133: two overlays open at once. Whichever closes
  // first, the page stays locked, and the gutter published, for the other.
  it.each([
    ["the inner", 1, 0],
    ["the outer", 0, 1],
  ])("holds for the other lock when %s one is released first", (_name, first, second) => {
    const real = window.getComputedStyle.bind(window);
    vi.spyOn(window, "getComputedStyle").mockImplementation((el, pseudo) =>
      el === document.documentElement
        ? ({ scrollbarGutter: "stable" } as CSSStyleDeclaration)
        : real(el, pseudo),
    );
    vi.spyOn(document.documentElement, "getBoundingClientRect").mockReturnValue({
      width: window.innerWidth - 15,
    } as DOMRect);
    document.body.style.overflow = "scroll";
    const gutter = () => document.documentElement.style.getPropertyValue(GUTTER_VAR);
    const undo = [lockScroll(), lockScroll()];
    undo[first]();
    // A second call of the same undo lets go of nothing more.
    undo[first]();
    expect(document.body.style.overflow).toBe("hidden");
    expect(gutter()).toBe("15px");
    undo[second]();
    expect(document.body.style.overflow).toBe("scroll");
    expect(gutter()).toBe("");
  });

  it("publishes no gutter where none is reserved: the lock pays it back as padding instead", () => {
    vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(
      window.innerWidth - 15,
    );
    const undo = lockScroll();
    expect(document.documentElement.style.getPropertyValue(GUTTER_VAR)).toBe("");
    undo();
  });
});
