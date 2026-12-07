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

  // Her title rule: the NAME's length picks the face (the role is a kicker).
  it("sets a short name in the display face and a long one in the heading face", () => {
    const short = render(CaseTitle, {
      title: "NBA 2K Mart - Experiential Activations",
      displayClass: "is-display",
      headingClass: "is-heading",
    });
    const mart = short.getByText("NBA 2K Mart");
    expect(mart.dataset.titleFace).toBe("display");
    expect(mart.classList.contains("is-display")).toBe(true);
    expect(mart.classList.contains("is-heading")).toBe(false);
    cleanup();

    const long = render(CaseTitle, {
      title: "NBA 2K Global Mass Reveal - Livestream & Campaign Beat",
      displayClass: "is-display",
      headingClass: "is-heading",
    });
    const reveal = long.getByText("NBA 2K Global Mass Reveal");
    expect(reveal.dataset.titleFace).toBe("heading");
    expect(reveal.classList.contains("is-heading")).toBe(true);
  });
});
