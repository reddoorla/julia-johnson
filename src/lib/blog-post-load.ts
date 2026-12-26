// One blog_post and its head payload for /blog/<uid>; a 404 while the type has no documents.
//
// The blog_post twin of $lib/page-load (P1-164b).

import { error } from "@sveltejs/kit";
import { ParsingError } from "@prismicio/client";

import type { BlogPostDocument } from "../../prismicio-types";
import { withDocumentLinks } from "$lib/cms-href";
import { isMiss, refuseBadUid } from "$lib/page-load";
import { pageMeta } from "$lib/page-meta";
import { linkResolver } from "$lib/prismicio";

/** The client surface the loader needs (as `PageClient` in $lib/page-load). */
export type BlogPostClient = {
  getByUID(type: "blog_post", uid: string): Promise<BlogPostDocument>;
  getAllByType(type: "blog_post"): Promise<BlogPostDocument[]>;
};

/** One post by its uid.
 *
 *  While no post is published, Prismic does not know the type's fields: its
 *  Content API refuses a query on `my.blog_post.uid` as an unexpected field
 *  (a ParsingError), and every /blog/<uid> answered 500 on the 2026-12-22
 *  build. So on that error alone the posts are listed instead, a query that
 *  names no field. With none it is a 404. With this one among them, it is the
 *  post: a first post that is still a draft is listed under a preview's ref,
 *  and whether Prismic accepts the uid query there is not known (#174).
 *  Otherwise the error stays loud: it may be about something else (or, in a
 *  preview with only drafts, the address may just be wrong). */
async function findPost(client: BlogPostClient, uid: string): Promise<BlogPostDocument> {
  try {
    return await client.getByUID("blog_post", uid);
  } catch (err) {
    if (isMiss(err)) error(404, "Page not found");
    if (!(err instanceof ParsingError)) throw err;
    const posts = await client.getAllByType("blog_post");
    if (posts.length === 0) error(404, "Page not found");
    const post = posts.find((p) => p.uid === uid);
    if (!post) throw err;
    return post;
  }
}

/** The post's title. The type has no title field (it was made in her Prismic
 *  repository and adopted as it was: P1-164b, the operator, 2026-12-21), so it
 *  is the meta title, else the first heading in the copy, else the uid: the
 *  page always has an h1 with words in it (#175). */
function postTitle({ data, uid }: BlogPostDocument): string {
  const heading = data.slices
    .flatMap((slice) => slice.primary.text)
    .map((node) => (node.type.startsWith("heading") && "text" in node ? node.text.trim() : ""))
    .find(Boolean);
  return data.meta_title?.trim() || heading || uid;
}

/** Load one `blog_post` document and the layout's head payload for it, with
 *  `loadPage`'s outcomes: a uid no post can hold, or a genuine miss, is a 404;
 *  anything else (an outage, a wrong repository name) is rethrown. */
export async function loadBlogPost(client: BlogPostClient, uid: string) {
  refuseBadUid(uid);
  const page = withDocumentLinks(await findPost(client, uid), linkResolver);
  return { page, ...pageMeta(page.data, postTitle(page)) };
}
