import type { ImageField, KeyTextField } from "@prismicio/client";

/** The SEO fields a page, a case study and a blog post have in common. */
type MetaFields = {
  meta_title: KeyTextField;
  meta_description: KeyTextField;
  meta_image: ImageField<never>;
};

/** The layout's SEO/head payload for a document (see <Seo> in +layout.svelte).
 *  Shared by every document loader so they stay identical (#176); each type
 *  words its own title, so the caller gives it.
 *  A meta title of only spaces counts as none: it is truthy, so it would keep
 *  the layout from falling back to the title (#175).
 *  The optional chaining on meta_image is deliberate — Prismic's empty-image
 *  shape has changed across API versions, so an unfilled image never throws. */
export function pageMeta(data: MetaFields, title: string) {
  return {
    title,
    meta_description: data.meta_description,
    meta_title: data.meta_title?.trim() || null,
    meta_image: data.meta_image?.url,
    meta_image_alt: data.meta_image?.alt ?? undefined,
  };
}
