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

  // #63: the moon and sun are the switch's end labels. A press on an end
  // shows that end's theme; a press on the track, or on the button itself (the
  // keyboard, and assistive tech, which may click the button's centre with a
  // pointer's detail and coordinates, as Firefox does), toggles.
  it("a press on an end shows its theme; anything else toggles", async () => {
    const { getByRole, getByTestId } = render(ThemeToggle);
    const button = getByRole("button", { name: "Light theme" });
    const theme = () => document.documentElement.dataset.theme;
    await fireEvent.click(getByTestId("theme-night"), { detail: 1 });
    expect(theme()).toBe("night");
    await fireEvent.click(getByTestId("theme-day"), { detail: 1 });
    expect(button.getAttribute("aria-pressed")).toBe("true");
    await fireEvent.click(getByTestId("theme-day"), { detail: 1 });
    expect(theme()).toBe("day");
    await fireEvent.click(getByTestId("theme-switch"), { detail: 1 });
    expect(theme()).toBe("night");
    // Firefox's assistive-tech click: on the button itself, with detail 1.
    for (const expected of ["day", "night", "day"]) {
      await fireEvent.click(button, { detail: 1 });
      expect(theme()).toBe(expected);
    }
    await fireEvent.click(button, { detail: 0 });
    expect(theme()).toBe("night");
  });

  // #63, round 5: a press that starts on an end and slips onto the track is
  // clicked on the button. The end it started on still wins, and only for
  // that press: once it is over, a click on the button itself toggles again.
  it("a press keeps the end it started on, for that press only", async () => {
    const { getByRole, getByTestId } = render(ThemeToggle);
    const button = getByRole("button", { name: "Light theme" });
    const theme = () => document.documentElement.dataset.theme;
    await fireEvent.pointerDown(getByTestId("theme-night"));
    await fireEvent.click(button, { detail: 1 });
    expect(theme()).toBe("night");
    await fireEvent.pointerDown(getByTestId("theme-day"));
    await fireEvent.click(button, { detail: 1 });
    expect(theme()).toBe("day");
    await fireEvent.pointerDown(getByTestId("theme-switch"));
    await fireEvent.click(button, { detail: 1 });
    expect(theme()).toBe("night");
    // A press on the moon released off the button: no click. The next click
    // on the button itself is someone else's, and toggles.
    await fireEvent.pointerDown(getByTestId("theme-night"));
    await fireEvent.pointerUp(document.body);
    await new Promise((done) => setTimeout(done));
    await fireEvent.click(button, { detail: 1 });
    expect(theme()).toBe("day");
    // The keyboard during a press on an end (detail 0) toggles.
    await fireEvent.pointerDown(getByTestId("theme-day"));
    await fireEvent.click(button, { detail: 0 });
    expect(theme()).toBe("night");
    // A click uses up the press: the next click on the button itself toggles.
    await fireEvent.pointerDown(getByTestId("theme-night"));
    await fireEvent.click(button, { detail: 1 });
    expect(theme()).toBe("night");
    await fireEvent.click(button, { detail: 1 });
    expect(theme()).toBe("day");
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
