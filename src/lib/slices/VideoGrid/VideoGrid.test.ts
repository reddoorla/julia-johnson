import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import VideoGrid from "./index.svelte";
import { ctx, img, media, slice } from "../_test-fixtures";
import { stubAnimate } from "../_test-fixtures";

beforeAll(stubAnimate);

afterEach(() => cleanup());

const yt = (url: string) => ({ embed_url: url, html: "<iframe></iframe>", type: "video" });

const fixture = () =>
  slice("video_grid", {
    heading: "",
    columns: "4",
    videos: [
      {
        title: "ADIDAB spot 1",
        video: media("https://julia-johnson.cdn.prismic.io/a.mp4"),
        embed: {},
        poster: img(),
      },
      {
        title: "ADIDAB short 1",
        video: { link_type: "Any" },
        embed: yt("https://youtu.be/8zEfr-CXJt8"),
        poster: {},
      },
      { title: "Empty row", video: { link_type: "Any" }, embed: {}, poster: {} },
    ],
  });

describe("VideoGrid slice", () => {
  it("renders a native file as a click-to-play video and skips an empty row", () => {
    const { container } = render(VideoGrid, { props: { ...ctx, slice: fixture() } });
    expect(container.querySelectorAll("li")).toHaveLength(2);
    const video = container.querySelector("video")!;
    expect(video.getAttribute("aria-label")).toBe("ADIDAB spot 1");
    expect(video.getAttribute("preload")).toBe("none");
    expect(video.hasAttribute("autoplay")).toBe(false);
  });

  it("loads no YouTube iframe until the poster button is pressed, then the nocookie player", async () => {
    const { container, getByRole } = render(VideoGrid, { props: { ...ctx, slice: fixture() } });
    expect(container.querySelector("iframe")).toBeNull();
    await fireEvent.click(getByRole("button", { name: "Play video: ADIDAB short 1" }));
    const iframe = container.querySelector("iframe")!;
    expect(new URL(iframe.src).hostname).toBe("www.youtube-nocookie.com");
    expect(iframe.src).toContain("/embed/8zEfr-CXJt8");
    expect(iframe.getAttribute("title")).toBe("ADIDAB short 1");
  });

  it("prefers the native file when a row has both", () => {
    const s = slice("video_grid", {
      heading: "",
      columns: "2",
      videos: [
        {
          title: "Both",
          video: media("https://julia-johnson.cdn.prismic.io/b.mp4"),
          embed: yt("https://youtu.be/8zEfr-CXJt8"),
          poster: {},
        },
      ],
    });
    const { container, queryByRole } = render(VideoGrid, { props: { ...ctx, slice: s } });
    expect(container.querySelector("video")).not.toBeNull();
    expect(queryByRole("button", { name: /^Play video:/ })).toBeNull();
  });
});
