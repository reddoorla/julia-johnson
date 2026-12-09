import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import TitleBlock from "./index.svelte";
import { ctx, img, rt, slice } from "../_test-fixtures";

afterEach(() => cleanup());

describe("TitleBlock slice", () => {
  it("renders the logo, the heading and the text", () => {
    const { getByAltText, getByRole, getByText } = render(TitleBlock, {
      props: {
        ...ctx,
        slice: slice("title_block", {
          logo: img("Nairobi logomark", 600, 600),
          heading: "",
          text: rt("books coming soon"),
          background: "forest",
        }),
      },
    });
    expect(getByAltText("Nairobi logomark")).toBeTruthy();
    expect(getByText("books coming soon")).toBeTruthy();
    expect(() => getByRole("heading")).toThrow();
  });

  it("renders a heading-only title line as an h2", () => {
    const { getByRole } = render(TitleBlock, {
      props: {
        ...ctx,
        slice: slice("title_block", {
          logo: {},
          heading: "ALL DAY I DREAM ABOUT BALL",
          text: [],
          background: "charcoal",
        }),
      },
    });
    expect(getByRole("heading", { level: 2, name: "ALL DAY I DREAM ABOUT BALL" })).toBeTruthy();
  });

  // Named by her text as written: the heading may be set in capitals by a
  // text-transform, and Chrome folds those into a name from content (#36).
  it("names its heading by her text as written", () => {
    const { getByRole } = render(TitleBlock, {
      props: {
        ...ctx,
        slice: slice("title_block", {
          logo: {},
          heading: "Quit Earth Campaign",
          text: [],
          background: "charcoal",
        }),
      },
    });
    expect(getByRole("heading", { level: 2 }).getAttribute("aria-label")).toBe(
      "Quit Earth Campaign",
    );
  });
});
