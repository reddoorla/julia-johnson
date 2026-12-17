import { describe, expect, it } from "vitest";
import { NotFoundError, RepositoryNotFoundError } from "@prismicio/client";

import { caseStudyOrder, loadCaseStudy, neighbours, type CaseStudyClient } from "./case-study-load";

const link = (uid: string, title: string, extra: Record<string, unknown> = {}) => ({
  case_study: {
    link_type: "Document",
    type: "case_study",
    id: uid,
    uid,
    data: { title },
    ...extra,
  },
});
const producing = (rows: unknown[]) =>
  ({
    uid: "producing",
    type: "page",
    data: { slices: [{ slice_type: "case_study_grid", primary: { case_studies: rows } }] },
  }) as never;
const study = (uid: string) =>
  ({ uid, type: "case_study", data: { title: `Title ${uid}`, slices: [] } }) as never;
const miss = () => new NotFoundError("No documents were returned", "https://x", undefined);

describe("caseStudyOrder / neighbours", () => {
  const order = caseStudyOrder(
    producing([
      link("a", "A"),
      link("gone", "G", { isBroken: true }),
      link("b", "B"),
      link("c", "C"),
    ]),
  );

  it("follows the Producing grid and skips broken links", () => {
    expect(order.map((r) => r.uid)).toEqual(["a", "b", "c"]);
  });

  it("gives the middle both neighbours, by grid order", () => {
    expect(neighbours(order, "b")).toEqual({
      prev: { href: "/producing/a", title: "A" },
      next: { href: "/producing/c", title: "C" },
    });
  });

  it("does not wrap at the ends", () => {
    expect(neighbours(order, "a").prev).toBeNull();
    expect(neighbours(order, "c").next).toBeNull();
  });

  it("gives a case study the grid does not list no neighbours", () => {
    expect(neighbours(order, "elsewhere")).toEqual({ prev: null, next: null });
  });
});

describe("loadCaseStudy", () => {
  const client = (pageBehaviour: () => Promise<unknown>) =>
    ({
      getByUID: async (type: string, uid: string) =>
        type === "case_study"
          ? uid === "missing"
            ? Promise.reject(miss())
            : study(uid)
          : pageBehaviour(),
    }) as unknown as CaseStudyClient;

  it("returns the document, its title and its neighbours", async () => {
    const data = await loadCaseStudy(
      client(async () => producing([link("a", "A"), link("b", "B")])),
      "a",
    );
    expect(data.title).toBe("Title a");
    expect(data.prev).toBeNull();
    expect(data.next).toEqual({ href: "/producing/b", title: "B" });
  });

  it("is a 404 for a case study that does not exist", async () => {
    await expect(
      loadCaseStudy(
        client(async () => producing([])),
        "missing",
      ),
    ).rejects.toMatchObject({
      status: 404,
    });
  });

  it("answers 404 for a backslash or control character without querying", async () => {
    let queried = 0;
    const counting = {
      getByUID: async (type: string) => {
        queried++;
        return type === "case_study" ? study("a") : producing([]);
      },
    } as unknown as CaseStudyClient;
    for (const uid of ["foo\\", '\\"', "a\nb", "a\tb", "a\rb", "a\u0000b", "a\u007fb"]) {
      await expect(loadCaseStudy(counting, uid)).rejects.toMatchObject({ status: 404 });
    }
    expect(queried).toBe(0);
  });

  it("still renders when the Producing page is missing, without neighbours", async () => {
    const data = await loadCaseStudy(
      client(() => Promise.reject(miss())),
      "a",
    );
    expect(data).toMatchObject({ prev: null, next: null });
  });

  it("stays loud on a wrong repository name or an outage", async () => {
    const wrongRepo = new RepositoryNotFoundError("Repository not found", "https://x", undefined);
    await expect(
      loadCaseStudy(
        client(() => Promise.reject(wrongRepo)),
        "a",
      ),
    ).rejects.toBe(wrongRepo);
  });
});
