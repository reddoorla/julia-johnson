import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import ProfileIntro from "./index.svelte";
import { ctx, img, rt, slice } from "../_test-fixtures";
import { stubAnimate } from "../_test-fixtures";

beforeAll(stubAnimate);

afterEach(() => cleanup());

const fixture = () =>
  slice("profile_intro", {
    photo: img("Julia and Nairobi on a green sofa"),
    headline: rt("Creative Producer.", "Experiential Producer.", "Visionary & Doer."),
    sections: [
      { label: "Experience", body: rt("2K Games", "Amazon MGM Studios") },
      { label: "Musings", body: rt("Life is Schrödinger’s cat paradox") },
    ],
  });

describe("ProfileIntro slice", () => {
  it("shows the photo with its alt text and every headline", () => {
    const { getByAltText, getByText } = render(ProfileIntro, {
      props: { ...ctx, slice: fixture() },
    });
    expect(getByAltText("Julia and Nairobi on a green sofa")).toBeTruthy();
    // Each title is two lines now (staggered, 2026-12-10), so it is matched
    // as its paragraph's whole text: still one phrase, its space intact.
    const said = (line: string) =>
      getByText(
        (_, el) => el?.tagName === "P" && el.textContent?.replace(/\s+/g, " ").trim() === line,
      );
    for (const line of ["Creative Producer.", "Experiential Producer.", "Visionary & Doer."]) {
      expect(said(line)).toBeTruthy();
    }
  });

  it("staggers each title: its first word on one line, the rest on the next", () => {
    const { getByText } = render(ProfileIntro, { props: { ...ctx, slice: fixture() } });
    for (const [line, first, rest] of [
      ["Creative Producer.", "Creative", "Producer."],
      ["Experiential Producer.", "Experiential", "Producer."],
      ["Visionary & Doer.", "Visionary", "& Doer."],
    ]) {
      const p = getByText(
        (_, el) => el?.tagName === "P" && el.textContent?.replace(/\s+/g, " ").trim() === line,
      );
      expect([...p.children].map((c) => c.textContent?.trim())).toEqual([first, rest]);
    }
  });

  it("opens a section on click, with aria-expanded and a labelled region", async () => {
    const { getByRole, queryByText } = render(ProfileIntro, {
      props: { ...ctx, slice: fixture() },
    });
    const trigger = getByRole("button", { name: "Experience" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(queryByText("2K Games")).toBeNull();
    await fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    const region = getByRole("region", { name: "Experience" });
    expect(region.id).toBe(trigger.getAttribute("aria-controls"));
    expect(region.textContent).toContain("2K Games");
  });

  it("keeps her words verbatim, curly apostrophe and umlaut included", async () => {
    const { getByRole, getByText } = render(ProfileIntro, { props: { ...ctx, slice: fixture() } });
    await fireEvent.click(getByRole("button", { name: "Musings" }));
    expect(getByText("Life is Schrödinger’s cat paradox")).toBeTruthy();
  });

  it("lets several sections be open at once", async () => {
    const { getByRole } = render(ProfileIntro, { props: { ...ctx, slice: fixture() } });
    await fireEvent.click(getByRole("button", { name: "Experience" }));
    await fireEvent.click(getByRole("button", { name: "Musings" }));
    expect(getByRole("button", { name: "Experience" }).getAttribute("aria-expanded")).toBe("true");
  });
});
