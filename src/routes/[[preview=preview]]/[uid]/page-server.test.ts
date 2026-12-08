import { describe, expect, it, vi } from "vitest";
import { isRedirect } from "@sveltejs/kit";

// Nairobi's page is parked (2026-12-08, $lib/parked-pages): Prismic still
// publishes it, so both the prerender list and a request must be kept from it.
const prismic = vi.hoisted(() => ({
  getAllByType: vi.fn(async (_type: string) => [] as { uid: string }[]),
  getByUID: vi.fn(async () => {
    throw new Error("the CMS must not be asked for a parked page");
  }),
}));
vi.mock("$lib/prismicio", () => ({
  isPlaceholderRepo: false,
  createClient: () => ({ getAllByType: prismic.getAllByType, getByUID: prismic.getByUID }),
}));

const { load, entries } = await import("./+page.server");

const loadUid = (uid: string) =>
  load({ params: { uid }, fetch: globalThis.fetch, cookies: {} } as unknown as Parameters<
    typeof load
  >[0]);

describe("a parked page", () => {
  it("redirects its address home with a 301", async () => {
    const thrown = await loadUid("nairobi").then(
      () => null,
      (e: unknown) => e,
    );
    expect(isRedirect(thrown)).toBe(true);
    expect(thrown).toMatchObject({ status: 301, location: "/" });
    expect(prismic.getByUID).not.toHaveBeenCalled();
  });

  it("is not prerendered, while every other published page is", async () => {
    prismic.getAllByType.mockResolvedValueOnce([
      { uid: "home" },
      { uid: "about" },
      { uid: "nairobi" },
      { uid: "producing" },
    ]);
    expect(await entries()).toEqual([{ uid: "about" }, { uid: "producing" }]);
  });
});
