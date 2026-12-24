import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import CaseStudyPage from "../../routes/[[preview=preview]]/producing/[uid]/+page.svelte";
import CaseStudyGrid from "./CaseStudyGrid/index.svelte";
import MediaCarousel from "./MediaCarousel/index.svelte";
import PhotoGrid from "./PhotoGrid/index.svelte";
import ProfileIntro from "./ProfileIntro/index.svelte";
import TitleBlock from "./TitleBlock/index.svelte";
import { ctx, img, rt, slice, stubAnimate } from "./_test-fixtures";

beforeAll(stubAnimate);
afterEach(() => cleanup());

// Her Prismic URLs carry no query string, so what a call site leaves out is
// left out of the request: every photo went out as JPEG until R11 (2026-12-24).
// The shared fixture's URL has `?auto=format`, which would hide that.
const photo = () => ({
  ...img("A photo", 3000, 2000),
  url: "https://images.prismic.io/julia-johnson/photo.jpg",
});

const thumbnailCard = {
  case_study: {
    link_type: "Document",
    id: "ho2k",
    uid: "ho2k",
    type: "case_study",
    url: "/producing/ho2k",
    data: { title: "House of 2K", thumbnail: photo() },
  },
};

const callSites: [string, () => { container: HTMLElement }][] = [
  [
    "the case-study hero",
    () =>
      render(CaseStudyPage, {
        props: {
          data: { title: "House of 2K", page: { data: { thumbnail: photo(), slices: [] } } },
        } as never,
      }),
  ],
  [
    "CaseStudyGrid",
    () =>
      render(CaseStudyGrid, {
        props: {
          ...ctx,
          slice: slice("case_study_grid", {
            eyebrow: "Work",
            intro: [],
            case_studies: [thumbnailCard],
          }),
        },
      }),
  ],
  [
    "MediaCarousel, a linked slide and a plain one",
    () =>
      render(MediaCarousel, {
        props: {
          ...ctx,
          slice: slice("media_carousel", {
            label: "Livestreams",
            slides: [
              {
                image: photo(),
                caption: "Linked",
                link: { link_type: "Web", url: "https://example.com" },
              },
              { image: photo(), caption: "Plain", link: { link_type: "Any" } },
            ],
          }),
        },
      }),
  ],
  [
    "PhotoGrid",
    () =>
      render(PhotoGrid, {
        props: {
          ...ctx,
          slice: slice("photo_grid", {
            heading: "",
            columns: "4",
            aspect: "original",
            photos: [{ image: photo(), caption: "" }],
          }),
        },
      }),
  ],
  [
    "ProfileIntro",
    () =>
      render(ProfileIntro, {
        props: {
          ...ctx,
          slice: slice("profile_intro", { photo: photo(), headline: rt("Hi"), sections: [] }),
        },
      }),
  ],
  [
    "TitleBlock",
    () =>
      render(TitleBlock, {
        props: { ...ctx, slice: slice("title_block", { logo: photo(), heading: "", text: [] }) },
      }),
  ],
];

const EXPECTED_IMAGES: Record<string, number> = {
  "MediaCarousel, a linked slide and a plain one": 2,
};

describe("every photo asks Prismic for AVIF, with a fallback, at the chosen quality", () => {
  it.each(callSites)("%s", (name, draw) => {
    const { container } = draw();
    const images = [...container.querySelectorAll<HTMLImageElement>("img[srcset]")];
    expect(images.length).toBeGreaterThanOrEqual(EXPECTED_IMAGES[name] ?? 1);

    for (const image of images) {
      const candidates = image.srcset.split(/,\s+/).map((c) => c.split(" ")[0]);
      expect(candidates.length).toBeGreaterThan(1);
      for (const url of [image.src, ...candidates]) {
        const params = new URL(url).searchParams;
        // `auto=format` picks the format from the browser's Accept header:
        // AVIF where it is taken, else WebP, else the original JPEG or PNG.
        expect(params.get("auto")?.split(",") ?? []).toEqual(
          expect.arrayContaining(["format", "compress"]),
        );
        // A fixed `fm` would send AVIF to a browser that cannot show it.
        expect(params.has("fm")).toBe(false);
        // `compress` without `q` picks a much lower quality, which wipes the
        // grain and the shadow detail out of her photos. See PHOTO_PARAMS.
        expect(params.get("q")).toBe("75");
      }
    }
  });
});
