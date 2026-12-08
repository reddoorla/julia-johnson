import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { ctx, slice } from "../_test-fixtures";

import Marquee from "./index.svelte";

const original = window.matchMedia;
afterEach(() => {
  cleanup();
  window.matchMedia = original;
});

/** Stub the OS preference before mounting: the reducedMotion store reads
 *  matchMedia afresh on every subscribe. */
async function mount(reduce: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: query.includes("prefers-reduced-motion") ? reduce : false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  return render(Marquee, {
    props: { ...ctx, slice: slice("marquee", { text: "television series" }) },
  });
}

const track = (c: HTMLElement) => c.querySelector("[aria-hidden='true'][data-moving]")!;

describe("Marquee slice", () => {
  it("exposes the words once to a screen reader; the scrolling copies are hidden", async () => {
    const { container } = await mount(false);
    const readable = [...container.querySelectorAll("p, span")].filter(
      (el) => el.textContent?.trim() === "television series" && !el.closest("[aria-hidden='true']"),
    );
    expect(readable).toHaveLength(1);
    expect(track(container).querySelectorAll("span").length).toBeGreaterThan(1);
  });

  it("moves by default and stops when paused", async () => {
    const { container, getByRole } = await mount(false);
    expect(track(container).getAttribute("data-moving")).toBe("true");
    await fireEvent.click(getByRole("button", { name: "Pause scrolling text" }));
    expect(track(container).getAttribute("data-moving")).toBe("false");
    expect(getByRole("button", { name: "Play scrolling text" })).toBeTruthy();
  });

  it("does not move, and offers no control, under prefers-reduced-motion", async () => {
    const { container, queryByRole } = await mount(true);
    expect(track(container).getAttribute("data-moving")).toBe("false");
    expect(queryByRole("button")).toBeNull();
  });
});
