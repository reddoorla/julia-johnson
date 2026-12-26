import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import { flushSync } from "svelte";
import CaseStudyPage from "../../routes/[[preview=preview]]/producing/[uid]/+page.svelte";
import { KEEP_JPEG } from "$lib/keep-jpeg";
import CaseStudyGrid from "./CaseStudyGrid/index.svelte";
import MediaCarousel from "./MediaCarousel/index.svelte";
import PhotoGrid from "./PhotoGrid/index.svelte";
import ProfileIntro from "./ProfileIntro/index.svelte";
import TitleBlock from "./TitleBlock/index.svelte";
import { ctx, img, rt, slice, stubAnimate } from "./_test-fixtures";

beforeAll(stubAnimate);
beforeAll(() => {
  // jsdom has no showModal (as in Modal.test.ts).
  HTMLDialogElement.prototype.showModal ??= function () {
    this.setAttribute("open", "");
  };
});
afterEach(() => cleanup());

// Bare, as her live Prismic URLs are, so a parameter in the output came from
// the call site. The shared fixture's URL has `?auto=format` of its own.
const photo = (name = "photo.jpg") => ({
  ...img("A photo", 3000, 2000),
  url: `https://images.prismic.io/julia-johnson/${name}`,
});

const card = (uid: string, name?: string) => ({
  case_study: {
    link_type: "Document",
    id: uid,
    uid,
    type: "case_study",
    url: `/producing/${uid}`,
    data: { title: uid, thumbnail: photo(name) },
  },
});

type CallSite = [string, number, (name?: string) => { container: HTMLElement }];

/** Those that keep a photo on the KEEP_JPEG list as JPEG. */
const listedCallSites: CallSite[] = [
  [
    // Tiles aside, the enlarged photo (#182).
    "PhotoGrid's viewer",
    1,
    (name) => {
      const { getByRole, container } = render(PhotoGrid, {
        props: {
          ...ctx,
          slice: slice("photo_grid", {
            heading: "",
            columns: "4",
            aspect: "original",
            photos: [{ image: photo(name), caption: "" }],
          }),
        },
      });
      flushSync(() => getByRole("button", { name: /^Open larger:/ }).click());
      return { container: container.querySelector("dialog")! };
    },
  ],
  [
    "the case-study hero",
    1,
    (name) =>
      render(CaseStudyPage, {
        props: {
          data: { title: "House of 2K", page: { data: { thumbnail: photo(name), slices: [] } } },
        } as never,
      }),
  ],
  [
    "CaseStudyGrid, the lead card and a plain one",
    2,
    (name) =>
      render(CaseStudyGrid, {
        props: {
          ...ctx,
          slice: slice("case_study_grid", {
            eyebrow: "Work",
            intro: [],
            case_studies: [card("ho2k", name), card("wwe-2k", name)],
          }),
        },
      }),
  ],
  [
    "PhotoGrid, two tiles",
    2,
    (name) =>
      render(PhotoGrid, {
        props: {
          ...ctx,
          slice: slice("photo_grid", {
            heading: "",
            columns: "4",
            aspect: "original",
            photos: [
              { image: photo(name), caption: "" },
              { image: photo(name), caption: "" },
            ],
          }),
        },
      }),
  ],
];

const callSites: CallSite[] = [
  ...listedCallSites,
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

/** Every URL a call site gives the browser: at least `count` images, each with a srcset. */
function urls({ container }: { container: HTMLElement }, count: number) {
  const images = [...container.querySelectorAll<HTMLImageElement>("img[srcset]")];
  expect(images.length).toBeGreaterThanOrEqual(count);
  return images.flatMap((image) => {
    const candidates = image.srcset.split(/,\s+/).map((c) => c.split(" ")[0]);
    expect(candidates.length).toBeGreaterThan(1);
    return [image.src, ...candidates];
  });
}

describe("each PrismicImage her pages use asks for AVIF, with a fallback, at the chosen quality", () => {
  it.each(callSites)("%s", (_name, count, draw) => {
    for (const url of urls(draw(), count)) {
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
  });
});

// AVIF would smooth the grain off these. No `auto`, `fm` or `q` is the JPEG as
// it was before.
describe("a photo on the KEEP_JPEG list stays JPEG", () => {
  const [listed] = KEEP_JPEG;
  it.each(listedCallSites)("%s", (_name, count, draw) => {
    for (const url of urls(draw(listed), count)) {
      expect(url).toContain(listed);
      const format = [...new URL(url).searchParams.keys()].filter((k) => /^(auto|fm|q)$/.test(k));
      expect(format).toEqual([]);
    }
  });
});
