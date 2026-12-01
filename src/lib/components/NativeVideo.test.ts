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

  it("has no captions track when no captions file is set", () => {
    const { container } = render(NativeVideo, {
      src: "https://example.com/fixture.mp4",
      title: "Fixture native video",
    });
    expect(container.querySelector("track")).toBeNull();
  });
});
