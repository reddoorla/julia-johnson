import { describe, expect, it } from "vitest";
import { embedYoutubeId, videoUrl, youtubeId } from "./video";

describe("videoUrl", () => {
  it("plays a media-library file and a web (R2) link alike", () => {
    expect(
      videoUrl({
        link_type: "Media",
        url: "https://julia.cdn.prismic.io/reel.mp4",
        kind: "file",
      } as never),
    ).toBe("https://julia.cdn.prismic.io/reel.mp4");
    expect(
      videoUrl({ link_type: "Web", url: "https://media.example.r2.dev/reel.mp4" } as never),
    ).toBe("https://media.example.r2.dev/reel.mp4");
  });

  it("refuses an empty link, a document link and a non-http URL", () => {
    expect(videoUrl({ link_type: "Any" } as never)).toBeNull();
    expect(videoUrl(undefined)).toBeNull();
    expect(
      videoUrl({ link_type: "Document", id: "x", type: "page", url: "/about" } as never),
    ).toBeNull();
    expect(videoUrl({ link_type: "Web", url: "javascript:alert(1)" } as never)).toBeNull();
  });
});

describe("youtubeId", () => {
  it.each([
    ["https://www.youtube.com/watch?v=8zEfr-CXJt8", "8zEfr-CXJt8"],
    ["https://youtu.be/8zEfr-CXJt8", "8zEfr-CXJt8"],
    ["https://www.youtube.com/embed/8zEfr-CXJt8?feature=oembed", "8zEfr-CXJt8"],
    ["https://youtube.com/shorts/8zEfr-CXJt8", "8zEfr-CXJt8"],
  ])("reads %s", (url, id) => expect(youtubeId(url)).toBe(id));

  it.each(["https://vimeo.com/123", "https://evil.example/watch?v=8zEfr-CXJt8", "not a url", ""])(
    "returns null for %s",
    (url) => expect(youtubeId(url)).toBeNull(),
  );

  it("reads an Embed field", () => {
    expect(
      embedYoutubeId({ embed_url: "https://youtu.be/PJQ6rJZWbEw", html: "<iframe/>" } as never),
    ).toBe("PJQ6rJZWbEw");
    expect(embedYoutubeId({} as never)).toBeNull();
  });
});
