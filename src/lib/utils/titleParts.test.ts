import { describe, expect, it } from "vitest";
import { titleParts } from "./titleParts";

describe("titleParts", () => {
  it("splits her 'Name - Role' at the spaced hyphen", () => {
    expect(titleParts("All Day I Dream About Ball - Live Action Campaign")).toEqual({
      name: "All Day I Dream About Ball",
      separator: " - ",
      role: "Live Action Campaign",
    });
  });

  it("splits at the first spaced dash, so a role keeps its own", () => {
    const parts = titleParts("WWE 2K - Campaign - Video Production");
    expect(parts.name).toBe("WWE 2K");
    expect(parts.role).toBe("Campaign - Video Production");
  });

  it("reads an en or em dash the same way", () => {
    expect(titleParts("NBA 2K Mart – Experiential").role).toBe("Experiential");
    expect(titleParts("NBA 2K Mart — Experiential").role).toBe("Experiential");
  });

  it("keeps a dash with nothing on one side as all name", () => {
    expect(titleParts("Name - ")).toEqual({ name: "Name - ", separator: "", role: "" });
    expect(titleParts(" - Role")).toEqual({ name: " - Role", separator: "", role: "" });
  });

  it("leaves a hyphenated word alone", () => {
    expect(titleParts("Spider-Man 2")).toEqual({ name: "Spider-Man 2", separator: "", role: "" });
  });

  it("loses no character: the parts rejoin to the title", () => {
    for (const t of [
      "A - B",
      "NBA 2K Global Mass Reveal - Livestream & Campaign Beat",
      "Solo",
      "",
    ]) {
      const p = titleParts(t);
      expect(p.name + p.separator + p.role).toBe(t);
    }
  });
});
