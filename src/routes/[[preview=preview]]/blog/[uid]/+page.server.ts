import { error } from "@sveltejs/kit";

import { loadBlogPost, type BlogPostClient } from "$lib/blog-post-load";
import { createClient, isPlaceholderRepo } from "$lib/prismicio";

export async function load({ params, fetch, cookies }) {
  // As the [uid] route: an unconfigured template answers 404 rather than
  // asking a repository that does not exist.
  if (isPlaceholderRepo) error(404, "Page not found");
  return loadBlogPost(createClient({ fetch, cookies }) as BlogPostClient, params.uid);
}

// Prerender every blog post at /blog/<uid>. There are none yet (0 on
// 2026-12-22), so this is an empty list and the route builds nothing. Nothing
// links here: no index or nav link was asked for.
export async function entries() {
  if (isPlaceholderRepo) return [];
  const docs = await createClient().getAllByType("blog_post");
  return docs.map((doc) => ({ uid: doc.uid }));
}
