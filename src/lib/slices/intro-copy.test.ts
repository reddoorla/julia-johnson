import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import TitleBlock from "./TitleBlock/index.svelte";
import VideoGrid from "./VideoGrid/index.svelte";
import PhotoGrid from "./PhotoGrid/index.svelte";
import { ctx, img, media, rt, slice } from "./_test-fixtures";

afterEach(() => cleanup());

// Julia, 2026-12-10, on House of 2K: "im just not sure what triggers what
// font ... the 'broadcast commercial etc' font seems different than for
// example 2K Mart tab where there is intermediary copy too". The same kind of
// line sat in a video grid's heading there (a Space Grotesk banner) and in a
// title block's text on WWE and 2K Mart (the body face). Whatever the role is
// called, both places must take the same one.
const roleOf = (el: Element | null) => {
  const roles = [...(el?.classList ?? [])].filter((c) => c.startsWith("type-"));
  expect(roles).toHaveLength(1);
  return roles[0];
};

const oneVideo = [
  {
    title: "A film",
    video: media("https://julia-johnson.cdn.prismic.io/a.mp4"),
    embed: {},
    poster: {},
  },
];

const line = "Broadcast commercial spots, Event content, & Talent led BTS";

describe("intermediary copy", () => {
  const titleText = () => {
    const { getByText } = render(TitleBlock, {
      props: {
        ...ctx,
        slice: slice("title_block", { heading: "", text: rt(line), background: "charcoal" }),
      },
    });
    const role = roleOf(getByText(line).closest("[class*='type-']"));
    cleanup();
    return role;
  };

  it("sets a video grid's sentence heading in the role of a title block's text", () => {
    const expected = titleText();
    const { getByRole } = render(VideoGrid, {
      props: {
        ...ctx,
        slice: slice("video_grid", { heading: line, columns: "3", videos: oneVideo }),
      },
    });
    expect(roleOf(getByRole("heading", { name: line }))).toBe(expected);
  });

  it("sets a photo grid's sentence heading in the role of a title block's text", () => {
    const expected = titleText();
    const { getByRole } = render(PhotoGrid, {
      props: {
        ...ctx,
        slice: slice("photo_grid", {
          heading: line,
          columns: "3",
          aspect: "original",
          photos: [{ image: img("A photo") }],
        }),
      },
    });
    expect(roleOf(getByRole("heading", { name: line }))).toBe(expected);
  });

  // A name above a grid is a section header, set as a title block's header
  // with the same words: "NYFW Photography" in capitals, and a name with one
  // long word ("Cinematography") in Space Grotesk. Neither is intermediary copy.
  for (const name of ["NYFW Photography", "Cinematography"]) {
    it(`keeps a grid heading that names something ("${name}") a header, as a title block sets it`, () => {
      const { getByRole } = render(TitleBlock, {
        props: {
          ...ctx,
          slice: slice("title_block", { heading: name, text: [], background: "charcoal" }),
        },
      });
      const expected = roleOf(getByRole("heading", { name }));
      cleanup();
      const grid = render(VideoGrid, {
        props: {
          ...ctx,
          slice: slice("video_grid", { heading: name, columns: "3", videos: oneVideo }),
        },
      });
      const role = roleOf(grid.getByRole("heading", { name }));
      expect(role).toBe(expected);
      expect(role).not.toBe(titleText());
    });
  }
});
