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
    const { container, getAllByRole } = render(VideoGrid, { props: { ...ctx, slice: fixture() } });
    expect(getAllByRole("listitem")).toHaveLength(2);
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
    const { container } = render(VideoGrid, { props: { ...ctx, slice: s } });
    expect(container.querySelector("video")).not.toBeNull();
    // A file tile has its own play button since 2026-12-14, so "no button" no
    // longer tells the two apart. A YouTube tile is a button holding its
    // poster <img> (or, played, an iframe); a file tile's button holds none.
    expect(container.querySelector("iframe, button img")).toBeNull();
  });

  // A video's frame takes the video's own shape, so a portrait is never
  // pillarboxed in a 16:9 tile. The scaffold spec measures the rendered box.
  const native = (title: string, poster: unknown, shape = "auto") => ({
    title,
    video: media(`https://julia-johnson.cdn.prismic.io/${title}.mp4`),
    embed: {},
    poster,
    shape,
  });
  // The shape the gallery gives a video's frame: its list item's ratio. jsdom
  // performs no layout; the scaffold spec measures the rendered box.
  const ratioOf = (el: Element) =>
    Number(
      el
        .closest("[role=listitem]")
        ?.getAttribute("style")
        ?.match(/--r:\s*([\d.]+)/)?.[1],
    );

  it("frames a portrait video at its poster's shape, and an editor's shape wins", () => {
    const s = slice("video_grid", {
      heading: "",
      columns: "2",
      videos: [
        native("tall", img("", 1080, 1920)),
        native("square-set", img("", 1920, 1080), "1:1"),
      ],
    });
    const { container } = render(VideoGrid, { props: { ...ctx, slice: s } });
    const [tall, square] = container.querySelectorAll("video");
    expect(ratioOf(tall)).toBeCloseTo(9 / 16, 4);
    expect(ratioOf(square)).toBe(1);
  });

  it("frames a YouTube Short at 9:16 and other embeds at 16:9", () => {
    const s = slice("video_grid", {
      heading: "",
      columns: "2",
      videos: [
        {
          title: "Short",
          video: { link_type: "Any" },
          embed: yt("https://www.youtube.com/shorts/8zEfr-CXJt8"),
          poster: {},
        },
        {
          title: "Wide",
          video: { link_type: "Any" },
          embed: yt("https://youtu.be/8zEfr-CXJt8"),
          poster: {},
        },
      ],
    });
    const { getByRole } = render(VideoGrid, { props: { ...ctx, slice: s } });
    const frame = (name: string) =>
      getByRole("button", { name: `Play video: ${name}` }).parentElement!;
    expect(ratioOf(frame("Short"))).toBeCloseTo(9 / 16, 4);
    expect(ratioOf(frame("Wide"))).toBeCloseTo(16 / 9, 4);
  });

  it("folds a wall of ten or more videos under a native disclosure, keeping every video in order", () => {
    const videos = Array.from({ length: 12 }, (_, i) =>
      native(`film-${i + 1}`, img("", 1920, 1080)),
    );
    const s = slice("video_grid", { heading: "", columns: "3", videos });
    const { container } = render(VideoGrid, { props: { ...ctx, slice: s } });
    const details = container.querySelector("details")!;
    expect(details).not.toBeNull();
    expect(details.open).toBe(false);
    // Every video is kept, the folded ones come last in order, and the
    // summary counts what it folds.
    const names = [...container.querySelectorAll("video")].map((v) => v.getAttribute("aria-label"));
    expect(names).toEqual(videos.map((v) => v.title));
    const folded = details.querySelectorAll("video").length;
    expect(folded).toBeGreaterThan(0);
    expect(details.querySelector("summary")!.textContent).toContain(`Show ${folded} more videos`);
    expect(names.slice(-folded)).toEqual(
      [...details.querySelectorAll("video")].map((v) => v.getAttribute("aria-label")),
    );
  });

  it("shows a short list whole, with no disclosure", () => {
    const videos = Array.from({ length: 3 }, (_, i) => native(`v${i}`, img("", 1920, 1080)));
    const s = slice("video_grid", { heading: "", columns: "3", videos });
    const { container } = render(VideoGrid, { props: { ...ctx, slice: s } });
    expect(container.querySelector("details")).toBeNull();
    expect(container.querySelectorAll("video")).toHaveLength(3);
  });

  it("runs four landscapes as pairs: none alone at the end, no squeezed row of three", () => {
    const videos = Array.from({ length: 4 }, (_, i) => native(`v${i}`, img("", 1920, 1080)));
    const s = slice("video_grid", { heading: "", columns: "3", videos });
    const { getAllByRole } = render(VideoGrid, { props: { ...ctx, slice: s } });
    // listitem → its phone line → its row: count the items sharing each row
    const rows = new Map<Element, number>();
    for (const item of getAllByRole("listitem")) {
      const row = item.parentElement!.parentElement!;
      rows.set(row, (rows.get(row) ?? 0) + 1);
    }
    const counts = [...rows.values()];
    expect(counts.at(-1)).toBeGreaterThan(1);
    expect(Math.max(...counts)).toBeLessThan(3);
  });

  // The shown rows' items, row by row and line by line: listitem → its phone
  // line → its row.
  const shownLines = (container: HTMLElement) =>
    [...container.querySelector(".media-rows")!.querySelectorAll(":scope > .media-row")].map(
      (row) =>
        [...row.querySelectorAll(":scope > .media-line")].map((line) =>
          [...line.querySelectorAll("[role=listitem] video")].map((v) =>
            v.getAttribute("aria-label"),
          ),
        ),
    );

  // reddoorla/julia-johnson#18: when the banded story strains (a landscape
  // left alone, or a row past maxSum) and the unbanded one strains too, the
  // opener keeps its band. 16:9, 9:16, 9:16, then four 16:9 is one of the
  // about 200 openers where both strain.
  it("keeps the opener's band when packing without it strains too", () => {
    const shapes = [[1920, 1080], [1080, 1920], [1080, 1920], ...Array(4).fill([1920, 1080])];
    const videos = shapes.map(([w, h], i) => native(`s${i}`, img("", w, h)));
    const s = slice("video_grid", { heading: "", columns: "3", videos });
    const { container } = render(VideoGrid, { props: { ...ctx, slice: s } });
    const rows = shownLines(container);
    // A band: the opener alone in the first row, on a line of its own.
    expect(rows[0]).toEqual([["s0"]]);
    expect(rows.flat(2)).toHaveLength(7);
  });

  // reddoorla/julia-johnson#17: a wall pairs its phone lines from each row's
  // start, so ADIDAB's all-16:9 wall runs band, pair, band at 390 rather than
  // two bands back to back.
  it("pairs a wall's phone lines from the start: a row's first line holds two", () => {
    const videos = Array.from({ length: 12 }, (_, i) => native(`w${i}`, img("", 1920, 1080)));
    const s = slice("video_grid", { heading: "", columns: "3", videos });
    const { container } = render(VideoGrid, { props: { ...ctx, slice: s } });
    const rows = shownLines(container);
    // The opener's band, then the first row that is not a feature.
    expect(rows[0]).toEqual([["w0"]]);
    const firstRow = rows[1];
    expect(firstRow.flat()).toHaveLength(3);
    expect(firstRow[0]).toHaveLength(2);
  });

  // Named by her text as written: the heading may be set in capitals by a
  // text-transform, and Chrome folds those into a name from content (#36).
  it("names its heading by her text as written", () => {
    const { getByRole } = render(VideoGrid, {
      props: {
        ...ctx,
        slice: slice("video_grid", {
          ...(fixture() as { primary: Record<string, unknown> }).primary,
          heading: "Quit Earth Campaign",
        }),
      },
    });
    expect(getByRole("heading", { level: 2 }).getAttribute("aria-label")).toBe(
      "Quit Earth Campaign",
    );
  });
});

// Her bespoke thumbnails (Julia, 2026-12-10: "i had uploaded individual
// bespoke thumbnails for all videos on squarespace"). Each row's Poster field
// is the thumbnail: set, it is what a visitor sees before pressing play; empty,
// a file shows the browser's first frame and a YouTube link YouTube's own
// thumbnail.
describe("VideoGrid posters", () => {
  const rows = (poster: unknown) =>
    slice("video_grid", {
      heading: "",
      columns: "2",
      videos: [
        {
          title: "File",
          video: media("https://julia-johnson.cdn.prismic.io/f.mp4"),
          embed: {},
          poster,
        },
        {
          title: "Tube",
          video: { link_type: "Any" },
          embed: yt("https://youtu.be/8zEfr-CXJt8"),
          poster,
        },
      ],
    });

  it("shows a set poster on a file and on a YouTube link", () => {
    const { container, getByRole } = render(VideoGrid, {
      props: { ...ctx, slice: rows(img("", 1920, 1080, "her-thumb.jpg")) },
    });
    expect(container.querySelector("video")!.getAttribute("poster")).toContain("her-thumb.jpg");
    const button = getByRole("button", { name: "Play video: Tube" });
    expect(button.querySelector("img")!.getAttribute("src")).toContain("her-thumb.jpg");
  });

  it("falls back when the poster is empty: no poster on a file, YouTube's thumbnail on a link", () => {
    const { container, getByRole } = render(VideoGrid, { props: { ...ctx, slice: rows({}) } });
    expect(container.querySelector("video")!.hasAttribute("poster")).toBe(false);
    const button = getByRole("button", { name: "Play video: Tube" });
    const thumb = button.querySelector("img")!;
    expect(thumb.getAttribute("src")).toBe("https://i.ytimg.com/vi/8zEfr-CXJt8/hqdefault.jpg");
    expect(thumb.hasAttribute("srcset")).toBe(false);
  });

  // The NBA 2K Global Reveal page (12-15): one YouTube video, the full content
  // column wide. Its poster was one 960px file drawn 1201px wide at 1280.
  // A lone portrait stands at the row cap, a third of the column wide at
  // 1280x800: claiming the column fetched about eleven times its pixels.
  it("clamps a portrait YouTube poster's sizes to the height the rows stand at", () => {
    const portrait = slice("video_grid", {
      heading: "",
      columns: "1",
      videos: [
        {
          title: "Tall",
          video: { link_type: "Any" },
          embed: yt("https://www.youtube.com/watch?v=Bdaa-NKsMpU"),
          poster: img("", 1080, 1920, "tall.jpg"),
          shape: "9:16",
        },
      ],
    });
    const { container, getByRole } = render(VideoGrid, { props: { ...ctx, slice: portrait } });
    // The cap the rows actually stand at, read from the rendered list.
    const cap = Number(
      /--cap:\s*(\d+(?:\.\d+)?)svh/.exec(
        container.querySelector('[role="list"]')!.getAttribute("style") ?? "",
      )![1],
    );
    const sizes = getByRole("button", { name: "Play video: Tall" })
      .querySelector("img")!
      .getAttribute("sizes")!;
    const entries = sizes.split(/, (?![^(]*\))/);
    expect(entries.length).toBeGreaterThan(0);
    for (const e of entries) {
      const vh = Number(/, (\d+)vh\)$/.exec(e)?.[1]);
      // Never short of the frame a capped portrait stands at, and no wider.
      expect(vh).toBeGreaterThanOrEqual(cap * (9 / 16));
      expect(vh).toBeLessThan(cap * (9 / 16) + 1);
    }
  });

  // #156: the frame is the Short's, the picture is not.
  it("claims the width a landscape poster is drawn at in a portrait frame", () => {
    const claimed = (w: number, h: number) => {
      const { getByRole } = render(VideoGrid, {
        props: {
          ...ctx,
          slice: slice("video_grid", {
            heading: "",
            columns: "1",
            videos: [
              {
                title: "Short",
                video: { link_type: "Any" },
                embed: yt("https://www.youtube.com/shorts/Bdaa-NKsMpU"),
                poster: img("", w, h, "short.jpg"),
                shape: "auto",
              },
            ],
          }),
        },
      });
      const sizes = getByRole("button", { name: "Play video: Short" })
        .querySelector("img")!
        .getAttribute("sizes")!;
      cleanup();
      return Number(/(\d+)vh/.exec(sizes)![1]);
    };
    expect(claimed(1920, 1080) / claimed(1080, 1920)).toBeCloseTo((16 / 9) ** 2, 1);
  });

  it("offers a lone YouTube poster at twice the width its sizes claim on a wide screen", () => {
    const lone = slice("video_grid", {
      heading: "",
      columns: "1",
      videos: [
        {
          title: "Reveal",
          video: { link_type: "Any" },
          embed: yt("https://www.youtube.com/watch?v=Bdaa-NKsMpU"),
          poster: img("", 2500, 1667, "reveal.jpg"),
          shape: "16:9",
        },
      ],
    });
    const { getByRole } = render(VideoGrid, { props: { ...ctx, slice: lone } });
    const poster = getByRole("button", { name: "Play video: Reveal" }).querySelector("img")!;
    // Each entry's claim without its media condition: the widths, never a breakpoint.
    const claims = (poster.getAttribute("sizes") ?? "")
      .split(/, (?![^(]*\))/)
      .map((e) => e.replace(/^\([^)]*\) /, ""))
      .flatMap((e) => [...e.matchAll(/(\d+)px/g)].map((m) => Number(m[1])));
    expect(claims.length, "sizes names the poster's width on a wide screen").toBeGreaterThan(0);
    const widths = (poster.getAttribute("srcset") ?? "")
      .split(", ")
      .map((c) => Number(/ (\d+)w$/.exec(c)?.[1] ?? 0));
    expect(Math.max(...widths)).toBeGreaterThanOrEqual(2 * Math.max(...claims));
  });
});
