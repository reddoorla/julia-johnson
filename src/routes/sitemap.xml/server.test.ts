import { describe, it, expect, vi } from "vitest";

// The placeholder starter: no Prismic documents at all. What must still appear
// is a hand-built route — see staticRoutes in +server.ts (the privacy page,
// once its policy is no longer a draft).
// `getAllByType` is a spy so the netlify.app cases can assert the CMS is never
// asked for documents the response would not list.
const prismic = vi.hoisted(() => ({
  isPlaceholderRepo: true,
  getAllByType: vi.fn(async (_type: string) => [] as unknown[]),
}));
const policy = vi.hoisted(() => ({ draft: true }));
vi.mock("$lib/privacy/policy", async (importOriginal) => {
  const real = await importOriginal<typeof import("$lib/privacy/policy")>();
  return {
    ...real,
    get PRIVACY_POLICY_DRAFT() {
      return policy.draft;
    },
  };
});
vi.mock("$lib/prismicio", () => ({
  get isPlaceholderRepo() {
    return prismic.isPlaceholderRepo;
  },
  createClient: () => ({ getAllByType: prismic.getAllByType }),
}));

const { GET, prerender } = await import("./+server");

const body = async (origin = "https://example.com") => {
  // `RequestHandler` returns MaybePromise<Response>, so await it rather than
  // reaching for .then — the union has no such method.
  const response = await GET({
    url: new URL(`${origin}/sitemap.xml`),
    fetch: globalThis.fetch,
  } as unknown as Parameters<typeof GET>[0]);
  return response.text();
};

const locs = (xml: string) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

describe("GET /sitemap.xml", () => {
  // Every other entry is discovered by querying the CMS, which structurally
  // cannot see a route that exists only in the filesystem.
  it("keeps the privacy page out while its policy is a DRAFT", async () => {
    expect(await body()).not.toContain("/privacy");
  });

  // The design pass restored the starter's /contact form (ask 7); it exists
  // only in the filesystem, so the CMS query cannot list it.
  it("lists the filesystem-only /contact route", async () => {
    expect(locs(await body()).some((loc) => loc.endsWith("/contact"))).toBe(true);
  });

  it("still emits a well-formed urlset with no Prismic documents", async () => {
    const xml = await body();
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain("<urlset");
    expect(xml).toContain("</urlset>");
  });
});

// #140: rendered per request so the netlify.app mirror can answer differently
// from the production domain — a prerendered sitemap lists the build origin's
// URLs on every host the build is served from.
describe("GET /sitemap.xml on a netlify.app host", () => {
  const wired = () => {
    prismic.isPlaceholderRepo = false;
    prismic.getAllByType.mockClear();
    // Each type answers with its own documents, and a type the case does not
    // name (blog_post) with none, as in her repository today.
    prismic.getAllByType.mockImplementation(async (type: string) =>
      type === "case_study"
        ? [{ uid: "nba-2k-mart", last_publication_date: "2026-09-02T00:00:00Z" }]
        : type === "page"
          ? [
              { uid: "home", last_publication_date: "2026-09-01T00:00:00Z" },
              { uid: "about", last_publication_date: "2026-09-01T00:00:00Z" },
            ]
          : [],
    );
  };

  it("is rendered per request, not baked at build time", () => {
    expect(prerender).toBe(false);
  });

  it("offers no URLs on the mirror", async () => {
    wired();
    const xml = await body("https://reddoor-wireframer.netlify.app");
    expect(locs(xml)).toEqual([]);
    expect(xml).toContain("<urlset");
  });

  it("does not ask Prismic for documents it would not list", async () => {
    wired();
    await body("https://reddoor-wireframer.netlify.app");
    expect(prismic.getAllByType).not.toHaveBeenCalled();
  });

  it("gives a per-request static route no lastmod, which would change on every fetch", async () => {
    wired();
    policy.draft = false;
    try {
      const xml = await body("https://www.example.com");
      expect(xml).toMatch(/<loc>https:\/\/www\.example\.com\/privacy<\/loc>\s*<\/url>/);
      expect(xml).toContain("<lastmod>2026-09-01T00:00:00.000Z</lastmod>");
    } finally {
      policy.draft = true;
    }
  });

  it("lists every page on the production domain, on that domain's origin", async () => {
    wired();
    expect(locs(await body("https://www.example.com"))).toEqual([
      "https://www.example.com/",
      "https://www.example.com/about",
      "https://www.example.com/producing/nba-2k-mart",
      "https://www.example.com/contact",
    ]);
  });
});

// Nairobi's page is parked (2026-12-08): still published in Prismic, so the
// CMS query returns it, and the sitemap must not offer an address that
// redirects home.
describe("GET /sitemap.xml with a parked page published", () => {
  it("leaves the parked page out and keeps the rest", async () => {
    prismic.isPlaceholderRepo = false;
    prismic.getAllByType.mockImplementation(async (type: string) =>
      type !== "page"
        ? []
        : [
            { uid: "about", last_publication_date: "2026-09-01T00:00:00Z" },
            { uid: "nairobi", last_publication_date: "2026-09-01T00:00:00Z" },
            // The same document under a renamed uid is found by its id.
            {
              id: "aw8QDBEAACgAgTb3",
              uid: "kenya-office",
              last_publication_date: "2026-09-01T00:00:00Z",
            },
          ],
    );
    const found = locs(await body("https://www.example.com"));
    expect(found).toContain("https://www.example.com/about");
    expect(found).not.toContain("https://www.example.com/nairobi");
    expect(found).not.toContain("https://www.example.com/kenya-office");
  });
});

// blog_post was adopted from her Prismic repository (P1-164b): a published
// post is listed at the address its route prerenders, /blog/<uid>.
describe("GET /sitemap.xml with a blog post published", () => {
  it("lists the post at /blog/<uid> with its lastmod", async () => {
    prismic.isPlaceholderRepo = false;
    prismic.getAllByType.mockImplementation(async (type: string) =>
      type === "blog_post"
        ? [{ uid: "first-post", last_publication_date: "2026-12-01T00:00:00Z" }]
        : [],
    );
    const xml = await body("https://www.example.com");
    expect(locs(xml)).toContain("https://www.example.com/blog/first-post");
    expect(xml).toMatch(
      /<loc>https:\/\/www\.example\.com\/blog\/first-post<\/loc>\s*<lastmod>2026-12-01T00:00:00\.000Z<\/lastmod>/,
    );
  });
});
