import { describe, it, expect, afterEach, vi } from "vitest";
import { render, cleanup, fireEvent } from "@testing-library/svelte";
import { tick } from "svelte";
import NativeVideo from "./NativeVideo.svelte";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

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

// A gallery tile reads as an image until it is played (the operator,
// 2026-12-14): no control bar at rest, one named play button over it, and the
// browser's controls once it is pressed. The reel (no `gallery`) is unchanged.
describe("NativeVideo in a gallery", () => {
  const props = { src: "https://example.com/fixture.mp4", title: "Fixture native video" };

  it("has no controls at rest, and a named play button announced once", () => {
    const { container, getByRole } = render(NativeVideo, { ...props, gallery: true });
    const video = container.querySelector("video");
    expect(video?.hasAttribute("controls")).toBe(false);
    expect(video?.getAttribute("aria-hidden")).toBe("true");
    expect(getByRole("button", { name: "Play video: Fixture native video" })).toBeTruthy();
  });

  // Focus moving to the video is checked in a real browser (the smoke spec):
  // jsdom treats no <video> as focusable.
  it("plays on press and shows its controls", async () => {
    const play = vi
      .spyOn(HTMLMediaElement.prototype, "play")
      .mockImplementation(() => Promise.resolve());
    const { container, getByRole, queryByRole } = render(NativeVideo, {
      ...props,
      gallery: true,
    });
    await fireEvent.click(getByRole("button", { name: "Play video: Fixture native video" }));
    await tick();
    const video = container.querySelector("video");
    expect(play).toHaveBeenCalledTimes(1);
    expect(video?.hasAttribute("controls")).toBe(true);
    expect(video?.hasAttribute("aria-hidden")).toBe(false);
    expect(queryByRole("button", { name: /^Play video/ })).toBeNull();
  });

  // Guards the swallowed rejection: without the catch, vitest fails the run on
  // an unhandled rejection.
  it("keeps its controls when the press cannot play the file", async () => {
    const play = vi
      .spyOn(HTMLMediaElement.prototype, "play")
      .mockImplementation(() => Promise.reject(new DOMException("no codec", "NotSupportedError")));
    const { container, getByRole } = render(NativeVideo, { ...props, gallery: true });
    await fireEvent.click(getByRole("button", { name: "Play video: Fixture native video" }));
    await tick();
    expect(play).toHaveBeenCalledTimes(1);
    expect(container.querySelector("video")?.hasAttribute("controls")).toBe(true);
  });

  it("outside a gallery (the reel) has its controls from the start and no overlay", () => {
    const { container, queryByRole } = render(NativeVideo, props);
    expect(container.querySelector("video")?.hasAttribute("controls")).toBe(true);
    expect(queryByRole("button")).toBeNull();
  });

  // Review round 2: a video already playing when the tile mounts (started
  // through the server-rendered controls before hydration) keeps its controls.
  it("stays a player when it is already playing at mount", () => {
    vi.spyOn(HTMLMediaElement.prototype, "paused", "get").mockReturnValue(false);
    const { container, queryByRole } = render(NativeVideo, { ...props, gallery: true });
    expect(container.querySelector("video")?.hasAttribute("controls")).toBe(true);
    expect(queryByRole("button", { name: /^Play video/ })).toBeNull();
  });

  it("leaves the quiet state when it starts some other way", async () => {
    const { container, queryByRole } = render(NativeVideo, { ...props, gallery: true });
    const video = container.querySelector("video")!;
    await fireEvent(video, new Event("play"));
    await tick();
    expect(video.hasAttribute("controls")).toBe(true);
    expect(video.hasAttribute("aria-hidden")).toBe(false);
    expect(queryByRole("button", { name: /^Play video/ })).toBeNull();
  });

  it("stays a player when it was played and paused before mount", () => {
    vi.spyOn(HTMLMediaElement.prototype, "currentTime", "get").mockReturnValue(12);
    const { container, queryByRole } = render(NativeVideo, { ...props, gallery: true });
    expect(container.querySelector("video")?.hasAttribute("controls")).toBe(true);
    expect(queryByRole("button", { name: /^Play video/ })).toBeNull();
  });

  // Review round 3: a keyboard visitor on the server-rendered controls keeps
  // them, and their focus, when the page hydrates.
  it("stays a player when it holds focus at mount", () => {
    vi.spyOn(document, "activeElement", "get").mockImplementation(
      () => document.querySelector("video") ?? document.body,
    );
    const { container, queryByRole } = render(NativeVideo, { ...props, gallery: true });
    expect(container.querySelector("video")?.hasAttribute("controls")).toBe(true);
    expect(queryByRole("button", { name: /^Play video/ })).toBeNull();
  });
});
