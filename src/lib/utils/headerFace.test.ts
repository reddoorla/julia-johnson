import { describe, expect, it } from "vitest";
import { DISPLAY_HEADER_MAX, DISPLAY_WORD_MAX, isDisplayHeader } from "./headerFace";

describe("isDisplayHeader", () => {
  it("takes a header that names something", () => {
    for (const h of ["WWE 2K Franchise", "NYFW Photography", "2K Mart - Miami, GTA Release Night"])
      expect(isDisplayHeader(h)).toBe(true);
  });

  it("leaves a sentence-long header out", () => {
    expect(isDisplayHeader("Broadcast commercial spots, Event content, & Talent led BTS")).toBe(
      false,
    );
  });

  it("switches exactly past the limit, counting code points after trimming", () => {
    const words = (n: number) => "x ".repeat(n / 2).trim() + (n % 2 ? "" : "x");
    expect([...words(DISPLAY_HEADER_MAX)].length).toBe(DISPLAY_HEADER_MAX);
    expect(isDisplayHeader(words(DISPLAY_HEADER_MAX))).toBe(true);
    expect(isDisplayHeader(words(DISPLAY_HEADER_MAX) + "x")).toBe(false);
    // Two UTF-16 units each: a .length count would call 40 of them 80.
    expect(isDisplayHeader("😀 ".repeat(DISPLAY_HEADER_MAX / 2).trim() + "😀")).toBe(true);
    expect(isDisplayHeader("   " + words(DISPLAY_HEADER_MAX) + "   ")).toBe(true);
  });

  it("leaves out a header with a word too wide for the column", () => {
    expect(isDisplayHeader("x".repeat(DISPLAY_WORD_MAX))).toBe(true);
    expect(isDisplayHeader("Cinematography")).toBe(false);
  });
});
