import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/svelte";

import TextBlock from "./index.svelte";
import { components } from "$lib/slices";

afterEach(() => cleanup());

const slice = (text: unknown[]) =>
  ({
    slice_type: "text_block",
    variation: "default",
    primary: { text },
    items: [],
    id: "text_block$1",
    slice_label: null,
  }) as never;

describe("TextBlock slice", () => {
  it("renders the post's copy, headings included, inside one tagged section", () => {
    const { container, getByRole } = render(TextBlock, {
      props: {
        slice: slice([
          { type: "heading2", text: "On set in Nairobi", spans: [] },
          { type: "paragraph", text: "Body copy from Prismic", spans: [] },
        ]),
      },
    });
    const sections = container.querySelectorAll("section");
    expect(sections).toHaveLength(1);
    expect(sections[0].getAttribute("data-slice-type")).toBe("text_block");
    expect(getByRole("heading", { level: 2, name: "On set in Nairobi" })).toBeTruthy();
    expect(getByRole("paragraph").textContent).toBe("Body copy from Prismic");
  });

  it("is what the slice zone renders for a text_block", () => {
    expect(components.text_block).toBe(TextBlock);
  });
});
