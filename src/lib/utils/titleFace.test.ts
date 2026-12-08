import { describe, expect, it } from "vitest";
import { DISPLAY_TITLE_MAX, isDisplayTitle } from "./titleFace";

describe("isDisplayTitle: under 20 characters is the display face", () => {
  it("sets her short titles in the display face", () => {
    for (const t of ["2K Mart", "Quit Earth", "WWE 2K", "Borderlands 4", "Contact"]) {
      expect(isDisplayTitle(t), t).toBe(true);
    }
  });

  it("sets her long titles in Space Grotesk", () => {
    for (const t of ["NBA 2K Global Mass Reveal", "All Day I Dream About Ball"]) {
      expect(isDisplayTitle(t), t).toBe(false);
    }
  });

  it("switches between 19 and 20 characters", () => {
    expect(DISPLAY_TITLE_MAX).toBe(20);
    expect(isDisplayTitle("a".repeat(19))).toBe(true);
    expect(isDisplayTitle("a".repeat(20))).toBe(false);
  });

  it("counts characters, not UTF-16 units, and ignores outer spaces", () => {
    expect(isDisplayTitle("é".repeat(19))).toBe(true);
    expect(isDisplayTitle(`  ${"a".repeat(19)}  `)).toBe(true);
  });
});
