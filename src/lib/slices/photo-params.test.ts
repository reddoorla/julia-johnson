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

// Bare, as her live Prismic URLs are, so a parameter in the output came from
// the call site. The shared fixture's URL has `?auto=format` of its own.
const photo = () => ({
  ...img("A photo", 3000, 2000),
  url: "https://images.prismic.io/julia-johnson/photo.jpg",
});

const card = (uid: string) => ({
  case_study: {
    link_type: "Document",
    id: uid,
    uid,
    type: "case_study",
    url: `/producing/${uid}`,
    data: { title: uid, thumbnail: photo() },
  },
});

const callSites: [string, string, () => { container: HTMLElement }][] = [
  [
    "the case-study hero",
    "92",
    () =>
      render(CaseStudyPage, {
        props: {
          data: { title: "House of 2K", page: { data: { thumbnail: photo(), slices: [] } } },
        } as never,
      }),
  ],
  [
    "CaseStudyGrid, the lead card and a plain one",
    "92",
    () =>
      render(CaseStudyGrid, {
        props: {
          ...ctx,
          slice: slice("case_study_grid", {
            eyebrow: "Work",
            intro: [],
            case_studies: [card("ho2k"), card("wwe-2k")],
          }),
        },
      }),
  ],
  [
    "MediaCarousel, a linked slide and a plain one",
    "85",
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
    "PhotoGrid, two tiles",
    "92",
    () =>
      render(PhotoGrid, {
        props: {
          ...ctx,
          slice: slice("photo_grid", {
            heading: "",
            columns: "4",
            aspect: "original",
            photos: [
              { image: photo(), caption: "" },
              { image: photo(), caption: "" },
            ],
          }),
        },
      }),
  ],
  [
    "ProfileIntro",
    "85",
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
    "92",
    () =>
      render(TitleBlock, {
        props: { ...ctx, slice: slice("title_block", { logo: photo(), heading: "", text: [] }) },
      }),
  ],
];

const EXPECTED_IMAGES: Record<string, number> = {
  "CaseStudyGrid, the lead card and a plain one": 2,
  "PhotoGrid, two tiles": 2,
  "MediaCarousel, a linked slide and a plain one": 2,
};

// Not the photo viewer: its URLs come from `imgix()`, with no `q` (#182).
describe("each PrismicImage her pages use asks Prismic for AVIF, with a fallback, at the chosen quality", () => {
  it.each(callSites)("%s, at q=%s", (name, quality, draw) => {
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
        expect(params.get("q")).toBe(quality);
      }
    }
  });
});
