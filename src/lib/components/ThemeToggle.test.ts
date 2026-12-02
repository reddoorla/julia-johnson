import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, within } from "@testing-library/svelte";
import ThemeToggle from "./ThemeToggle.svelte";
import { THEME_KEY, themeState } from "$lib/theme.svelte";

afterEach(() => {
  cleanup();
  delete document.documentElement.dataset.theme;
  themeState.day = false;
  localStorage.clear();
});

describe("ThemeToggle", () => {
  it("is a toggle button named Light theme, not pressed on Night", () => {
    const { getByRole } = render(ThemeToggle);
    expect(getByRole("button", { name: "Light theme" }).getAttribute("aria-pressed")).toBe("false");
  });

  it("turns Day on and off, and remembers each choice", async () => {
    const { getByRole } = render(ThemeToggle);
    const button = getByRole("button", { name: "Light theme" });
    await fireEvent.click(button);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(document.documentElement.dataset.theme).toBe("day");
    expect(localStorage.getItem(THEME_KEY)).toBe("day");
    await fireEvent.click(button);
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.dataset.theme).toBe("night");
    expect(localStorage.getItem(THEME_KEY)).toBe("night");
  });

  it("reads a Day the head script already set", async () => {
    document.documentElement.dataset.theme = "day";
    const { getByRole } = render(ThemeToggle);
    await Promise.resolve();
    expect(getByRole("button", { name: "Light theme" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("keeps its visible label as its name in the menu", () => {
    const { getByRole } = render(ThemeToggle, { variant: "text" });
    expect(getByRole("button", { name: "Light theme" }).textContent).toContain("Light theme");
  });

  it("the menu row shows its state with a switch, hidden from the name", () => {
    const { getByRole, getByTestId } = render(ThemeToggle, { variant: "text" });
    const button = getByRole("button", { name: "Light theme" });
    expect(button.contains(getByTestId("theme-switch"))).toBe(true);
    expect(getByTestId("theme-switch").getAttribute("aria-hidden")).toBe("true");
  });

  // Whatever the bar draws (a switch since #63), it is decoration: the name
  // is the label alone, and nothing inside the button is read out.
  it("the bar's drawing is hidden from its name", () => {
    const { getByRole } = render(ThemeToggle);
    const button = getByRole("button", { name: "Light theme" });
    for (const child of button.children)
      expect(child.getAttribute("aria-hidden"), child.outerHTML).toBe("true");
  });

  // #63: the moon and sun are the switch's end labels, so a pointer press
  // beside the track shows that side's theme; on the track, it toggles; the
  // keyboard (no pointer, `detail` 0) toggles. jsdom lays nothing out, so the
  // track's edges are given. Round 3: a zoomed track has fractional edges and
  // a press reports a whole-pixel clientX, so "on the track" is where the
  // press landed, not a comparison with the edges.
  it("a pointer press beside the track shows that side's theme", async () => {
    const { getByRole, getByTestId } = render(ThemeToggle);
    const button = getByRole("button", { name: "Light theme" });
    const track = getByTestId("theme-switch");
    track.getBoundingClientRect = () =>
      ({ left: 100.4, right: 136.4, width: 36, top: 0, bottom: 20 }) as DOMRect;
    const press = (on: Element, clientX: number, detail = 1) =>
      fireEvent.click(on, { clientX, detail });
    await press(button, 90);
    expect(document.documentElement.dataset.theme).toBe("night");
    await press(button, 150);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    await press(button, 150);
    expect(document.documentElement.dataset.theme).toBe("day");
    // Beside the track's right edge, reported inside it: still the sun's side.
    await press(button, 136);
    expect(document.documentElement.dataset.theme).toBe("day");
    // On its left edge, reported a pixel short of it: a toggle, each time.
    await press(track, 100);
    expect(document.documentElement.dataset.theme).toBe("night");
    await press(track, 100);
    expect(document.documentElement.dataset.theme).toBe("day");
    await press(button, 90, 0);
    expect(document.documentElement.dataset.theme).toBe("night");
  });

  it("two toggles share one state", async () => {
    const one = render(ThemeToggle);
    const two = render(ThemeToggle, { variant: "text" });
    await fireEvent.click(within(one.container).getByRole("button", { name: "Light theme" }));
    expect(
      within(two.container)
        .getByRole("button", { name: "Light theme" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });
});
