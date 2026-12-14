import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, cleanup } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import ContentWidth, { edgeWidth } from "./ContentWidth.svelte";

class FakeIntersectionObserver {
  callback: IntersectionObserverCallback;
  constructor(cb: IntersectionObserverCallback) {
    this.callback = cb;
  }
  observe() {}
  disconnect() {}
  unobserve() {}
  takeRecords() {
    return [];
  }
}

beforeEach(() => {
  // @ts-expect-error — replacing global for test
  window.IntersectionObserver = FakeIntersectionObserver;
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => false,
  }));
});

afterEach(() => cleanup());

const body = () =>
  createRawSnippet(() => ({
    render: () => "<p>Inner content</p>",
  }));

describe("ContentWidth", () => {
  it("hands the content to the scroll reveal when animateInOnScroll is true", () => {
    const { getByText } = render(ContentWidth, {
      animateInOnScroll: true,
      children: body(),
    });

    const inner = getByText("Inner content").parentElement as HTMLElement;
    expect(inner.hasAttribute("data-reveal")).toBe(true);
  });

  it("does not apply animateIn styles when animateInOnScroll is false", () => {
    const { getByText } = render(ContentWidth, {
      animateInOnScroll: false,
      children: body(),
    });

    const inner = getByText("Inner content").parentElement as HTMLElement;
    expect(inner.style.opacity).toBe("");
    expect(inner.style.transform).toBe("");
  });
});

// reddoorla/julia-johnson#31: the edge fade must cover exactly the margin the
// content's box leaves, at every width. jsdom lays nothing out, so the
// expectation is the box's classes read the way a browser resolves them,
// written independently of the component's branches: the fade's maths had a
// fourth case (`(w - 1220) / 2` up to its 1340) that the CSS never draws.
describe("ContentWidth's edge fade", () => {
  // The box's own left margin, from its classes, as a browser resolves them:
  // below xl, `mx-[4%]` and `w-[92%]` capped at 1220px, left-aligned by its
  // 4% margin; from xl, `xl:mx-auto` centres `w-[92%]` capped at 1440px.
  const XL = 1280; // Tailwind v4's xl: 80rem at the 16px root.
  const drawnMargin = (w: number) => (w < XL ? w * 0.04 : (w - Math.min(w * 0.92, 1440)) / 2);

  for (const w of [390, 900, 1279, 1280, 1300, 1330, 1339, 1340, 1440, 1600, 1920]) {
    it(`is the content's margin at ${w}px`, () => {
      expect(edgeWidth(w)).toBeCloseTo(drawnMargin(w), 5);
    });
  }
});
