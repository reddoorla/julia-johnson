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

/** A client whose getByUID and whose list of posts behave as given. By default
 *  the list must not be asked for: a post costs one request. */
const clientThat = (
  behaviour: (type: string, uid: string) => Promise<unknown>,
  list: () => Promise<unknown[]> = async () => {
    throw new Error("the posts must not be listed");
  },
) =>
  ({
    getByUID: behaviour,
    // Only blog_post is listed: any other type's documents say nothing.
    getAllByType: (type: string) => (type === "blog_post" ? list() : Promise.resolve([{}])),
  }) as unknown as BlogPostClient;

/** What Prismic answers to a uid query on a type with no published document. */
const unexpectedField = new ParsingError(
  "[function at(..)] unexpected field 'my.blog_post.uid'",
  "https://x",
  undefined,
);
const refused = async () => {
  throw unexpectedField;
};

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

  // The model has no title field, and the page's h1 is this title (#175).
  describe("the title", () => {
    const text = (...nodes: [type: string, text: string][]) => ({
      slice_type: "text_block",
      primary: { text: nodes.map(([type, text]) => ({ type, text, spans: [] })) },
    });
    const titleOf = async (data: Record<string, unknown>) =>
      (
        await loadBlogPost(
          clientThat(async () => post(data)),
          "first-post",
        )
      ).title;
    const copy = [
      text(["paragraph", "An opening line"]),
      text(["heading2", " "], ["heading3", " On set in Nairobi "], ["heading2", "Later"]),
    ];

    it("is the meta title, trimmed, over a heading in the copy", async () => {
      expect(await titleOf({ meta_title: " On set ", slices: copy })).toBe("On set");
    });

    it.each([null, "", "  "])(
      "with the meta title %j, is the first heading with words",
      async (meta_title) => {
        expect(await titleOf({ meta_title, slices: copy })).toBe("On set in Nairobi");
      },
    );

    it("with neither, is the uid", async () => {
      expect(await titleOf({ slices: [text(["paragraph", "Only copy"])] })).toBe("first-post");
      expect(await titleOf({})).toBe("first-post");
    });
  });

  it("resolves a document link in the post's copy to its address", async () => {
    const link = { link_type: "Document", type: "case_study", uid: "adidab", id: "x" };
    const client = clientThat(async () =>
      post({ slices: [{ slice_type: "text_block", primary: { text: [], link } }] }),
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
  it("answers 404 while there are no posts", async () => {
    expect(
      await status(
        loadBlogPost(
          clientThat(refused, async () => []),
          "no-such-post",
        ),
      ),
    ).toBe(404);
  });

  // Under a preview's ref a draft is listed, whether or not Prismic then knows
  // its uid field (#174).
  it("finds the post in the list when the uid query is refused", async () => {
    const other = { ...(post({ meta_title: "Other" }) as object), uid: "other" };
    const client = clientThat(refused, async () => [other, post({ meta_title: "On set" })]);
    await expect(loadBlogPost(client, "first-post")).resolves.toMatchObject({ title: "On set" });
  });

  it("lets a refused query through when there are posts but not this one", async () => {
    const client = clientThat(refused, async () => [post({})]);
    expect(await status(loadBlogPost(client, "nope"))).toBe(unexpectedField);
  });

  it("rethrows an outage on the list rather than calling it a 404", async () => {
    const outage = new Error("ECONNRESET");
    const client = clientThat(refused, async () => {
      throw outage;
    });
    expect(await status(loadBlogPost(client, "first-post"))).toBe(outage);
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
