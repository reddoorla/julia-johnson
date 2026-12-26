import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import MediaCarousel from "./index.svelte";
import { ctx, img, slice } from "../_test-fixtures";
import { stubAnimate } from "../_test-fixtures";

beforeAll(stubAnimate);

afterEach(() => cleanup());

describe("MediaCarousel slice", () => {
  it("renders a named carousel with each slide's caption", () => {
    const { getByRole, getAllByText } = render(MediaCarousel, {
      props: {
        ...ctx,
        slice: slice("media_carousel", {
          label: "Livestreams",
          slides: [
            {
              image: img("Reacher livestream set", 1600, 900, "r.jpg"),
              caption: "Reacher S1 Launch Livestream",
              link: { link_type: "Any" },
            },
            {
              image: img("SDCC stage", 1600, 900, "s.jpg"),
              caption: "SDCC Cast Livestream 1",
              link: { link_type: "Any" },
            },
          ],
        }),
      },
    });
    expect(getByRole("region", { name: "Livestreams" })).toBeTruthy();
    expect(getAllByText("Reacher S1 Launch Livestream").length).toBeGreaterThan(0);
  });

  // #181: without `sizes` a browser takes a slide for the screen's width.
  it("tells the browser how wide a slide is drawn, linked or not", () => {
    const { container } = render(MediaCarousel, {
      props: {
        ...ctx,
        slice: slice("media_carousel", {
          label: "Livestreams",
          slides: [
            { image: img("A", 1600, 900, "a.jpg"), caption: "", link: { link_type: "Any" } },
            {
              image: img("B", 1600, 900, "b.jpg"),
              caption: "",
              link: { link_type: "Web", url: "https://example.com/b" },
            },
          ],
        }),
      },
    });
    const sizes = [...container.querySelectorAll("img")].map((i) => i.getAttribute("sizes"));
    expect(sizes).toHaveLength(2);
    for (const s of sizes) expect(s).toMatch(/50vw/);
  });

  // A linked slide whose image has no alt and which has no caption used to be
  // an unnamed link (review round 2). Its name falls back caption → alt → slot.
  it("names every linked slide, even with no caption and no alt", () => {
    const { getByRole } = render(MediaCarousel, {
      props: {
        ...ctx,
        slice: slice("media_carousel", {
          label: "Livestreams",
          slides: [
            {
              image: img("", 1600, 900, "a.jpg"),
              caption: "",
              link: { link_type: "Web", url: "https://example.com/a" },
            },
            {
              image: img("SDCC stage", 1600, 900, "b.jpg"),
              caption: "",
              link: { link_type: "Web", url: "https://example.com/b" },
            },
          ],
        }),
      },
    });
    expect(getByRole("link", { name: "Slide 1" })).toBeTruthy();
    expect(getByRole("link", { name: "SDCC stage" })).toBeTruthy();
  });

  it("renders nothing without an image", () => {
    const { container } = render(MediaCarousel, {
      props: {
        ...ctx,
        slice: slice("media_carousel", {
          label: "",
          slides: [{ image: {}, caption: "x", link: {} }],
        }),
      },
    });
    expect(container.querySelector("[data-slice-type]")).toBeNull();
  });
});
