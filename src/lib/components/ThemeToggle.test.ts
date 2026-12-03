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

  // Whatever it draws (a switch since #63, in the bar and the phone menu), it
  // is decoration: the name is the label alone, and nothing inside the button
  // is read out.
  it("its drawing is hidden from its name", () => {
    const { getByRole } = render(ThemeToggle);
    const button = getByRole("button", { name: "Light theme" });
    for (const child of button.children)
      expect(child.getAttribute("aria-hidden"), child.outerHTML).toBe("true");
  });

  // The moon and sun are labels: a press anywhere flips the theme, whatever it
  // lands on (the operator, 2026-12-02: "whole switch toggles"). The keyboard
  // and assistive tech (which may click the button itself with a pointer's
  // detail, as Firefox does) flip it too.
  it("any press flips the theme, wherever it lands", async () => {
    const { getByRole, getByTestId } = render(ThemeToggle);
    const button = getByRole("button", { name: "Light theme" });
    const theme = () => document.documentElement.dataset.theme;
    const presses: [Element, number, string][] = [
      [getByTestId("theme-night"), 1, "day"],
      [getByTestId("theme-night"), 1, "night"],
      [getByTestId("theme-day"), 1, "day"],
      [getByTestId("theme-day"), 1, "night"],
      [getByTestId("theme-switch"), 1, "day"],
      [button, 1, "night"],
      [button, 0, "day"],
    ];
    for (const [target, detail, expected] of presses) {
      await fireEvent.click(target, { detail });
      expect(theme(), target.outerHTML.slice(0, 40)).toBe(expected);
    }
    expect(button.getAttribute("aria-pressed")).toBe("true");
  });

  it("two toggles share one state", async () => {
    const one = render(ThemeToggle);
    const two = render(ThemeToggle);
    await fireEvent.click(within(one.container).getByRole("button", { name: "Light theme" }));
    expect(
      within(two.container)
        .getByRole("button", { name: "Light theme" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });
});
