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

  // The operator, 2026-12-02: "for the dark light make it a switch rather
  // than just as sun/moon". The bar's toggle draws the menu row's switch.
  it("the bar draws a switch too, hidden from the name", () => {
    const { getByRole, getByTestId } = render(ThemeToggle);
    const button = getByRole("button", { name: "Light theme" });
    expect(button.contains(getByTestId("theme-switch"))).toBe(true);
    expect(getByTestId("theme-switch").getAttribute("aria-hidden")).toBe("true");
  });

  // Round 1: the moon and sun are the switch's end labels, so a press on one
  // shows its own theme rather than flipping to the other.
  it("a press on the bar's moon or sun shows that theme", async () => {
    const { getByRole, getByTestId } = render(ThemeToggle);
    const button = getByRole("button", { name: "Light theme" });
    await fireEvent.click(getByTestId("theme-night"));
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.dataset.theme).toBe("night");
    await fireEvent.click(getByTestId("theme-day"));
    expect(button.getAttribute("aria-pressed")).toBe("true");
    await fireEvent.click(getByTestId("theme-day"));
    expect(document.documentElement.dataset.theme).toBe("day");
    await fireEvent.click(getByTestId("theme-switch"));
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
