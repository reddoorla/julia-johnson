import { describe, expect, it } from "vitest";

import { pageMeta } from "./page-meta";

// The five keys here are exactly what +layout.svelte's <Seo> reads from
// page.data (title / meta_title / meta_description / meta_image /
// meta_image_alt). Rename one and this test, not a silent blank <title>, fails.
//
// Left untyped so it stays a plain object — that's what lets the spreads below
// build variants of it; `meta` casts to what pageMeta takes.
const data = {
  meta_title: "Our Team | Clinic",
  meta_description: "Meet the team.",
  meta_image: { url: "https://images.prismic.io/og.png", alt: "Team photo" },
};
const meta = (fields: object) =>
  pageMeta(fields as unknown as Parameters<typeof pageMeta>[0], "Our Team");

describe("pageMeta", () => {
  it("maps a document's SEO fields and its title onto the layout's <Seo> payload", () => {
    expect(meta(data)).toEqual({
      title: "Our Team",
      meta_title: "Our Team | Clinic",
      meta_description: "Meet the team.",
      meta_image: "https://images.prismic.io/og.png",
      meta_image_alt: "Team photo",
    });
  });

  it("is undefined-safe when the SEO tab is empty", () => {
    expect(meta({ ...data, meta_image: undefined })).toMatchObject({
      title: "Our Team",
      meta_image: undefined,
      meta_image_alt: undefined,
    });
  });

  // Truthy, so it would win over the title in the layout and leave the page
  // with the bare site name (#175).
  it("counts a meta title of only spaces as none", () => {
    expect(meta({ ...data, meta_title: "  " }).meta_title).toBeNull();
  });
});
