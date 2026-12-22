import { describe, expect, it, vi } from "vitest";
import { isHttpError } from "@sveltejs/kit";

const prismic = vi.hoisted(() => ({
  isPlaceholderRepo: false,
  getAllByType: vi.fn(async (_type: string) => [] as { uid: string }[]),
  // How many blog_post documents the repository has.
  getByType: vi.fn(async (_type: string, _params?: unknown) => ({ total_results_size: 1 })),
  getByUID: vi.fn(async (_type: string, uid: string): Promise<unknown> => ({
    uid,
    type: "blog_post",
    data: { slices: [], meta_title: "On set", meta_description: null, meta_image: {} },
  })),
}));
vi.mock("$lib/prismicio", async (importOriginal) => ({
  linkResolver: (await importOriginal<typeof import("$lib/prismicio")>()).linkResolver,
  get isPlaceholderRepo() {
    return prismic.isPlaceholderRepo;
  },
  createClient: () => ({
    getAllByType: prismic.getAllByType,
    getByType: prismic.getByType,
    getByUID: prismic.getByUID,
  }),
}));

const { load, entries } = await import("./+page.server");

const loadUid = (uid: string) =>
  load({ params: { uid }, fetch: globalThis.fetch, cookies: {} } as unknown as Parameters<
    typeof load
  >[0]);

describe("the /blog/[uid] route", () => {
  it("prerenders one address per blog_post", async () => {
    prismic.getAllByType.mockResolvedValueOnce([{ uid: "first-post" }, { uid: "second" }]);
    await expect(entries()).resolves.toEqual([{ uid: "first-post" }, { uid: "second" }]);
    expect(prismic.getAllByType).toHaveBeenLastCalledWith("blog_post");
  });

  it("prerenders nothing while there are no posts", async () => {
    await expect(entries()).resolves.toEqual([]);
  });

  it("loads the post by its uid", async () => {
    await expect(loadUid("first-post")).resolves.toMatchObject({
      page: { uid: "first-post" },
      title: "On set",
    });
    expect(prismic.getByUID).toHaveBeenLastCalledWith("blog_post", "first-post");
  });

  it("answers 404 while the repository has no posts", async () => {
    prismic.getByType.mockResolvedValueOnce({ total_results_size: 0 });
    prismic.getByUID.mockClear();
    const thrown = await loadUid("no-such-post").catch((e: unknown) => e);
    expect(isHttpError(thrown) && thrown.status).toBe(404);
    expect(prismic.getByUID).not.toHaveBeenCalled();
  });

  it("asks nothing of an unconfigured repository", async () => {
    prismic.isPlaceholderRepo = true;
    prismic.getAllByType.mockClear();
    try {
      await expect(entries()).resolves.toEqual([]);
      expect(prismic.getAllByType).not.toHaveBeenCalled();
    } finally {
      prismic.isPlaceholderRepo = false;
    }
  });
});
