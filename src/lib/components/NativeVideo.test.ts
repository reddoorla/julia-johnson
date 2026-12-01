import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/svelte";
import NativeVideo from "./NativeVideo.svelte";

afterEach(() => cleanup());

describe("NativeVideo captions", () => {
  it("carries a captions track when a captions file is set", () => {
    const { container } = render(NativeVideo, {
      src: "https://example.com/fixture.mp4",
      title: "Fixture native video",
      captions: "https://example.com/fixture.vtt",
    });
    const track = container.querySelector('track[kind="captions"]');
    expect(track).not.toBeNull();
    expect(track?.getAttribute("src")).toBe("https://example.com/fixture.vtt");
  });

  // The captions file is on Prismic's CDN, another origin: a browser fetches a
  // cross-origin <track> only when the media element is in CORS mode, and
  // without it the captions silently never load (review round 2, critical).
  it("requests its media in CORS mode, so a cross-origin captions file loads", () => {
    const { container } = render(NativeVideo, {
      src: "https://example.com/fixture.mp4",
      title: "Fixture native video",
      captions: "https://example.com/fixture.vtt",
    });
    expect(container.querySelector("video")?.getAttribute("crossorigin")).toBe("anonymous");
  });

  it("has no captions track when no captions file is set", () => {
    const { container } = render(NativeVideo, {
      src: "https://example.com/fixture.mp4",
      title: "Fixture native video",
    });
    expect(container.querySelector("track")).toBeNull();
  });
});
