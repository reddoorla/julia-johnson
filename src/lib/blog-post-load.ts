// One blog_post and its head payload for /blog/<uid>; a 404 while the type has no documents.
//
// The blog_post twin of $lib/page-load (P1-164b).

import { error } from "@sveltejs/kit";
import { NotFoundError, RepositoryNotFoundError } from "@prismicio/client";

import type { BlogPostDocument } from "../../prismicio-types";
import { withDocumentLinks } from "$lib/cms-href";
import { linkResolver } from "$lib/prismicio";

/** The client surface the loader needs (as `PageClient` in $lib/page-load). */
export type BlogPostClient = {
  getByType(
    type: "blog_post",
    params?: { pageSize?: number },
  ): Promise<{ total_results_size: number }>;
  getByUID(type: "blog_post", uid: string): Promise<BlogPostDocument>;
};

/** Load one `blog_post` document and the layout's head payload for it.
 *
 *  The type was made in her Prismic repository, not in this one, and adopted
 *  (P1-164b, the operator, 2026-12-21): it has a uid, a slice zone that takes
 *  only `text_block`, and the SEO fields, but no title field. So the page's
 *  title is its meta title, and with none, nothing (the layout then uses the
 *  site's name).
 *
 *  While no post is published, Prismic does not know the type's fields: its
 *  Content API refuses a query on `my.blog_post.uid` as an unexpected field
 *  (a ParsingError), and every /blog/<uid> answered 500 on the 2026-12-22
 *  build. So the loader first asks whether the type has any documents, and
 *  with none answers 404 without the uid query. The count is asked of the
 *  same client, so under a preview's ref a draft-only post counts; whether
 *  Prismic then accepts the uid query under that ref, before any post is
 *  published, is untested (#174).
 *
 *  Past that count, the outcomes are `loadPage`'s: a uid no post can hold, or
 *  a genuine miss, is a 404; anything else (an outage, a wrong repository
 *  name) is rethrown, so it fails a prerender loudly. */
export async function loadBlogPost(client: BlogPostClient, uid: string) {
  if (/[\\\p{Cc}]/u.test(uid)) error(404, "Page not found");
  try {
    const { total_results_size } = await client.getByType("blog_post", { pageSize: 1 });
    if (total_results_size === 0) error(404, "Page not found");
    const page = withDocumentLinks(await client.getByUID("blog_post", uid), linkResolver);
    return {
      page,
      title: page.data.meta_title ?? "",
      meta_description: page.data.meta_description,
      meta_title: page.data.meta_title,
      meta_image: page.data.meta_image?.url,
      meta_image_alt: page.data.meta_image?.alt ?? undefined,
    };
  } catch (err) {
    if (err instanceof NotFoundError && !(err instanceof RepositoryNotFoundError)) {
      error(404, "Page not found");
    }
    throw err;
  }
}
