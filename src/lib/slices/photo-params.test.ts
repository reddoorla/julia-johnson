import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import MediaCarousel from "./MediaCarousel/index.svelte";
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

const callSites: [string, number, () => { container: HTMLElement }][] = [
  [
    "MediaCarousel, a linked slide and a plain one",
    2,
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
    "ProfileIntro",
    1,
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
    1,
    () =>
      render(TitleBlock, {
        props: { ...ctx, slice: slice("title_block", { logo: photo(), heading: "", text: [] }) },
      }),
  ],
];

// The case-study hero, CaseStudyGrid and PhotoGrid send JPEG on purpose: see
// PHOTO_PARAMS.
describe("a PrismicImage with PHOTO_PARAMS asks for AVIF, with a fallback, at the chosen quality", () => {
  it.each(callSites)("%s", (_name, count, draw) => {
    const { container } = draw();
    const images = [...container.querySelectorAll<HTMLImageElement>("img[srcset]")];
    expect(images.length).toBeGreaterThanOrEqual(count);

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
        expect(params.get("q")).toBe("92");
      }
    }
  });
});
