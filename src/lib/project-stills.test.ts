import { describe, expect, it } from "vitest";
import { OVERVIEW_MIN, stillsOf, storyOf } from "./project-stills";

const img = (n: number) => ({
  url: `https://images.prismic.io/x/${n}.jpg`,
  alt: `Photo ${n}`,
  dimensions: { width: 1500, height: 1000 },
  id: `${n}`,
  edit: { x: 0, y: 0, zoom: 1, background: "" },
  copyright: null,
});
const grid = (...ns: number[]) => ({
  slice_type: "photo_grid",
  primary: { photos: ns.map((n) => ({ image: img(n), caption: n === 2 ? "Two" : null })) },
});
const title = { slice_type: "title_block", primary: { heading: "NYFW" } };
const video = { slice_type: "video_grid", primary: {} };

describe("stillsOf", () => {
  it("gathers every photo of every PhotoGrid, in page order, with captions", () => {
    const stills = stillsOf([grid(1, 2), title, video, grid(3)]);
    expect(stills.map((s) => s.image.alt)).toEqual(["Photo 1", "Photo 2", "Photo 3"]);
    expect(stills[1].caption).toBe("Two");
  });

  it("skips empty photos and other slices", () => {
    const empty = { slice_type: "photo_grid", primary: { photos: [{ image: {} }] } };
    expect(stillsOf([empty, title, video])).toEqual([]);
    expect(stillsOf(null)).toEqual([]);
  });
});

describe("storyOf", () => {
  it("takes the PhotoGrids out once the overview shows their stills", () => {
    const slices = [grid(1, 2), title, video, grid(3)];
    const story = storyOf(slices, stillsOf(slices));
    expect(story.map((s) => s.slice_type)).toEqual(["title_block", "video_grid"]);
  });

  it(`keeps the slices as they are under ${OVERVIEW_MIN} stills (no overview)`, () => {
    const slices = [grid(1), title, video];
    expect(storyOf(slices, stillsOf(slices))).toEqual(slices);
  });
});
