import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import CaseTitle from "./CaseTitle.svelte";

afterEach(() => cleanup());

describe("CaseTitle", () => {
  // Her words stay verbatim: the name/role split is visual only, so the text a
  // screen reader or a copy-paste gets is her title, character for character.
  it("keeps her title's every character, separator included", () => {
    for (const title of [
      "All Day I Dream About Ball - Live Action Campaign",
      "NBA 2K Global Mass Reveal - Livestream & Campaign Beat",
      "Amazon MGM Studios",
    ]) {
      const { container } = render(CaseTitle, { title });
      expect(container.textContent).toBe(title);
      cleanup();
    }
  });

  it("sets the role apart from the name", () => {
    const { getByText } = render(CaseTitle, { title: "WWE 2K - Campaign Video Production" });
    const name = getByText("WWE 2K");
    const role = getByText("Campaign Video Production");
    expect(name).not.toBe(role);
    expect(name.contains(role)).toBe(false);
  });

  // Every name takes the display face, long or short (Julia, 2026-12-08:
  // "consistency of headers"; her 12-03 20-character rule is retired).
  it("sets every name in the display face, however long", () => {
    for (const [title, name] of [
      ["NBA 2K Mart - Experiential Activations", "NBA 2K Mart"],
      ["NBA 2K Global Mass Reveal - Livestream & Campaign Beat", "NBA 2K Global Mass Reveal"],
    ]) {
      const { getByText } = render(CaseTitle, { title, displayClass: "is-display" });
      expect(getByText(name).classList.contains("is-display")).toBe(true);
      cleanup();
    }
  });
});
