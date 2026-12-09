import { beforeEach, describe, expect, it, vi } from "vitest";
import { isHttpError, isRedirect } from "@sveltejs/kit";

// Nairobi's page is parked (2026-12-08, $lib/parked-pages): Prismic still
// publishes it, so both the prerender list and a request must be kept from it.
const prismic = vi.hoisted(() => ({
  getAllByType: vi.fn(async (_type: string) => [] as { id?: string; uid: string }[]),
  getByUID: vi.fn(async (_type: string, _uid: string): Promise<unknown> => {
    throw new Error("the CMS must not be asked for a parked page");
  }),
}));
vi.mock("$lib/prismicio", async (importOriginal) => ({
  linkResolver: (await importOriginal<typeof import("$lib/prismicio")>()).linkResolver,
  isPlaceholderRepo: false,
  createClient: () => ({ getAllByType: prismic.getAllByType, getByUID: prismic.getByUID }),
}));

// `building` is true only while the prerender runs; each case sets it.
const app = vi.hoisted(() => ({ building: false }));
vi.mock("$app/env", () => ({
  get building() {
    return app.building;
  },
}));

const { load, entries } = await import("./+page.server");

const loadUid = (uid: string) =>
  load({ params: { uid }, fetch: globalThis.fetch, cookies: {} } as unknown as Parameters<
    typeof load
  >[0]);

const refuse = async (_type: string, _uid: string): Promise<unknown> => {
  throw new Error("the CMS must not be asked for a parked page");
};

/** The parked Nairobi document, as if its uid were renamed in Prismic. */
const kenyaOffice = {
  id: "aw8QDBEAACgAgTb3",
  uid: "kenya-office",
  type: "page",
  lang: "en-us",
  data: { title: [], slices: [], meta_title: null, meta_description: null, meta_image: {} },
};

const log = vi.spyOn(console, "error").mockImplementation(() => {});

describe("a parked page", () => {
  // Each case starts from a CMS that refuses, so no case leans on the order.
  beforeEach(() => {
    prismic.getByUID.mockReset();
    prismic.getByUID.mockImplementation(refuse);
    prismic.getAllByType.mockReset();
    prismic.getAllByType.mockResolvedValue([]);
    app.building = false;
    log.mockClear();
  });

  it("redirects its address home with a 301", async () => {
    const thrown = await loadUid("nairobi").then(
      () => null,
      (e: unknown) => e,
    );
    expect(isRedirect(thrown)).toBe(true);
    expect(thrown).toMatchObject({ status: 301, location: "/" });
    expect(prismic.getByUID).not.toHaveBeenCalled();
  });

  it("redirects its address whatever its case", async () => {
    const thrown = await loadUid("Nairobi").then(
      () => null,
      (e: unknown) => e,
    );
    expect(thrown).toMatchObject({ status: 301, location: "/" });
  });

  // Renaming the uid in Prismic must not un-park it: the id still matches.
  it("redirects home under a renamed uid, found by its document id", async () => {
    prismic.getByUID.mockResolvedValueOnce(kenyaOffice);
    const thrown = await loadUid("kenya-office").then(
      () => null,
      (e: unknown) => e,
    );
    // The CMS was asked, so the uid did not match: the id after the fetch did.
    expect(prismic.getByUID).toHaveBeenCalledWith("page", "kenya-office", expect.anything());
    expect(isRedirect(thrown)).toBe(true);
    expect(thrown).toMatchObject({ status: 301, location: "/" });
    // At runtime it is a plain redirect: nothing is logged.
    expect(log).not.toHaveBeenCalled();
  });

  // A typed link to the renamed uid would lead the prerender crawler here. A
  // redirect would be written as a 200 meta-refresh file the uid-only build
  // check cannot see, so the build fails instead, naming the uid (#102).
  it("fails the prerender under a renamed uid, naming it", async () => {
    app.building = true;
    prismic.getByUID.mockResolvedValueOnce(kenyaOffice);
    const thrown = await loadUid("kenya-office").then(
      () => null,
      (e: unknown) => e,
    );
    expect(isRedirect(thrown)).toBe(false);
    expect(isHttpError(thrown, 500)).toBe(true);
    // Kit never logs a 500's message, so the build log has the reason only if
    // load prints it.
    expect(log).toHaveBeenCalledWith(expect.stringContaining("/kenya-office"));
  });

  // The parked address is redirected before the CMS is asked, so the new
  // branch is never reached: this pins that order, should the check move.
  it("still redirects its own address with a 301 during the prerender", async () => {
    app.building = true;
    const thrown = await loadUid("nairobi").then(
      () => null,
      (e: unknown) => e,
    );
    expect(thrown).toMatchObject({ status: 301, location: "/" });
  });

  it("is not prerendered, while every other published page is", async () => {
    prismic.getAllByType.mockResolvedValueOnce([
      { uid: "home" },
      { uid: "about" },
      { uid: "nairobi" },
      { uid: "producing" },
      { id: "aw8QDBEAACgAgTb3", uid: "kenya-office" },
    ]);
    expect(await entries()).toEqual([{ uid: "about" }, { uid: "producing" }]);
  });
});
