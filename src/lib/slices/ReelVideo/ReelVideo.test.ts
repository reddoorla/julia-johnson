import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import ReelVideo from "./index.svelte";
import { ctx, img, media, slice } from "../_test-fixtures";

afterEach(() => cleanup());

describe("ReelVideo slice", () => {
  it("renders a named, click-to-play video that never autoplays or preloads", () => {
    const { container } = render(ReelVideo, {
      props: {
        ...ctx,
        slice: slice("reel_video", {
          title: "Julia Johnson Producing Reel",
          video: media("https://julia-johnson.cdn.prismic.io/julia-johnson/reel.mp4"),
          poster: img("Reel poster"),
        }),
      },
    });
    const video = container.querySelector("video")!;
    expect(video.getAttribute("src")).toBe(
      "https://julia-johnson.cdn.prismic.io/julia-johnson/reel.mp4",
    );
    expect(video.getAttribute("aria-label")).toBe("Julia Johnson Producing Reel");
    expect(video.hasAttribute("controls")).toBe(true);
    expect(video.hasAttribute("autoplay")).toBe(false);
    expect(video.getAttribute("preload")).toBe("none");
    expect(video.getAttribute("poster")).toContain("images.prismic.io");
  });

  it("plays a web link (the R2 move) the same way", () => {
    const { container } = render(ReelVideo, {
      props: {
        ...ctx,
        slice: slice("reel_video", {
          title: "Reel",
          video: { link_type: "Web", url: "https://media.example.com/reel.mp4" },
          poster: {},
        }),
      },
    });
    expect(container.querySelector("video")?.getAttribute("src")).toBe(
      "https://media.example.com/reel.mp4",
    );
  });

  it("renders no player when no video is set", () => {
    const { container } = render(ReelVideo, {
      props: {
        ...ctx,
        slice: slice("reel_video", { title: "", video: { link_type: "Any" }, poster: {} }),
      },
    });
    expect(container.querySelector("video")).toBeNull();
  });
});
