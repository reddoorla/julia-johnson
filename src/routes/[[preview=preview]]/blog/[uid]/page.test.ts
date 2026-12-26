import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/svelte";

import { loadBlogPost, type BlogPostClient } from "$lib/blog-post-load";
import Page from "./+page.svelte";

afterEach(() => cleanup());

const nodes = [
  { type: "heading1", text: "On set in Nairobi", spans: [] },
  { type: "paragraph", text: "Body copy from Prismic", spans: [] },
];

/** The page as the loader feeds it, for a post with these fields. */
async function renderPost(data: Record<string, unknown>) {
  const post = {
    uid: "first-post",
    type: "blog_post",
    data: { slices: [], meta_title: null, meta_description: null, meta_image: {}, ...data },
  };
  const client = { getByUID: async () => post } as unknown as BlogPostClient;
  const loaded = await loadBlogPost(client, "first-post");
  return render(Page, { props: { data: loaded as never } });
}

describe("the blog post page", () => {
  // #175: with no meta title there was no level-1 heading at all (an editor's
  // own heading1 renders at level 2), and with one of spaces, an empty one.
  it.each([
    ["On set", "On set"],
    [null, "On set in Nairobi"],
    ["  ", "On set in Nairobi"],
  ])("with the meta title %j has one h1, %j", async (meta_title, name) => {
    const { getAllByRole } = await renderPost({
      meta_title,
      slices: [
        {
          slice_type: "text_block",
          variation: "default",
          id: "t$1",
          items: [],
          primary: { text: nodes },
        },
      ],
    });
    expect(getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([name]);
  });

  it("names a post with no copy by its uid", async () => {
    const { getAllByRole } = await renderPost({});
    expect(getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["first-post"]);
  });
});
