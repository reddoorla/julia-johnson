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
