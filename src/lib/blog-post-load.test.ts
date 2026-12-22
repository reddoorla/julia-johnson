import { describe, expect, it } from "vitest";
import { isHttpError } from "@sveltejs/kit";
import { NotFoundError, ParsingError, RepositoryNotFoundError } from "@prismicio/client";

import { loadBlogPost, type BlogPostClient } from "./blog-post-load";

const post = (data: Record<string, unknown>) =>
  ({
    id: "post1",
    uid: "first-post",
    type: "blog_post",
    data: { slices: [], meta_title: null, meta_description: null, meta_image: {}, ...data },
  }) as never;

/** A client whose repository has `posts` blog_post documents (one, by
 *  default) and whose getByUID behaves as given. */
const clientThat = (behaviour: (type: string, uid: string) => Promise<unknown>, posts = 1) =>
  ({
    // Only blog_post is counted: any other type's documents say nothing.
    getByType: async (type: string, _params?: unknown) => ({
      total_results_size: type === "blog_post" ? posts : 99,
    }),
    getByUID: behaviour,
  }) as unknown as BlogPostClient;

const status = (p: Promise<unknown>) =>
  p.then(
    () => "resolved",
    (e: unknown) => (isHttpError(e) ? e.status : e),
  );

describe("loadBlogPost", () => {
  it("asks for a blog_post by its uid and returns it with its head payload", async () => {
    const asked: string[] = [];
    const client = clientThat(async (type, uid) => {
      asked.push(`${type}/${uid}`);
      return post({ meta_title: "On set", meta_description: "A day on set" });
    });
    await expect(loadBlogPost(client, "first-post")).resolves.toMatchObject({
      title: "On set",
      meta_title: "On set",
      meta_description: "A day on set",
    });
    expect(asked).toEqual(["blog_post/first-post"]);
  });

  // The model has no title field: with no meta title the page has no h1 and
  // the layout falls back to the site's name.
  it("gives an empty title when the post has no meta title", async () => {
    const client = clientThat(async () => post({}));
    await expect(loadBlogPost(client, "first-post")).resolves.toMatchObject({ title: "" });
  });

  it("resolves a document link in the post's copy to its address", async () => {
    const link = { link_type: "Document", type: "case_study", uid: "adidab", id: "x" };
    const client = clientThat(async () =>
      post({ slices: [{ slice_type: "text_block", primary: { link } }] }),
    );
    const { page } = await loadBlogPost(client, "first-post");
    expect(JSON.stringify(page)).toContain('"url":"/producing/adidab"');
  });

  it("turns a Prismic miss into a 404", async () => {
    const client = clientThat(async () => {
      throw new NotFoundError("No documents were returned", "https://x", undefined);
    });
    expect(await status(loadBlogPost(client, "nope"))).toBe(404);
  });

  // Prismic knows a type's fields only from its documents: with no blog_post
  // published, its Content API refuses `my.blog_post.uid` as an unexpected
  // field (a ParsingError), which answered 500 for every /blog/<uid> on the
  // 2026-12-22 production build. With no posts there is nothing to find.
  it("answers 404, without the uid query, while there are no posts", async () => {
    const asked: string[] = [];
    const client = clientThat(async (type, uid) => {
      asked.push(`${type}/${uid}`);
      throw new ParsingError(
        "[function at(..)] unexpected field 'my.blog_post.uid'",
        "https://x",
        undefined,
      );
    }, 0);
    expect(await status(loadBlogPost(client, "no-such-post"))).toBe(404);
    expect(asked).toEqual([]);
  });

  it("still lets a ParsingError through once posts exist", async () => {
    const parsing = new ParsingError("bad query", "https://x", undefined);
    const client = clientThat(async () => {
      throw parsing;
    });
    expect(await status(loadBlogPost(client, "first-post"))).toBe(parsing);
  });

  it("answers 404 for a uid with a backslash without asking the CMS", async () => {
    const client = clientThat(async () => {
      throw new Error("the CMS must not be asked");
    });
    expect(await status(loadBlogPost(client, "foo\\"))).toBe(404);
  });

  it("keeps a wrong repository name loud", async () => {
    const wrong = new RepositoryNotFoundError("no repo", "https://x", undefined);
    const client = clientThat(async () => {
      throw wrong;
    });
    expect(await status(loadBlogPost(client, "first-post"))).toBe(wrong);
  });

  it("rethrows an outage rather than calling it a 404", async () => {
    const outage = new Error("ECONNRESET");
    const client = clientThat(async () => {
      throw outage;
    });
    expect(await status(loadBlogPost(client, "first-post"))).toBe(outage);
  });
});
