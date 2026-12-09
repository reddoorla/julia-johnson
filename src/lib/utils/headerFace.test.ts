import { describe, expect, it } from "vitest";
import { DISPLAY_HEADER_MAX, headerClass } from "./headerFace";

describe("headerClass", () => {
  it("sets a header that names something in the display face", () => {
    for (const h of [
      "WWE 2K Franchise",
      "Quit Earth Campaign",
      "2K Mart - Miami, GTA Release Night",
    ])
      expect(headerClass(h)).toBe("type-display-card");
  });

  it("keeps a sentence-long header in Space Grotesk", () => {
    expect(headerClass("Broadcast commercial spots, Event content, & Talent led BTS")).toBe(
      "type-banner",
    );
  });

  it("switches exactly past the limit, counting code points", () => {
    expect(headerClass("x".repeat(DISPLAY_HEADER_MAX))).toBe("type-display-card");
    expect(headerClass("x".repeat(DISPLAY_HEADER_MAX + 1))).toBe("type-banner");
    expect(headerClass("é".repeat(DISPLAY_HEADER_MAX))).toBe("type-display-card");
  });
});
