import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import CaseStudyGrid from "./index.svelte";
import { ctx, img, rt, slice } from "../_test-fixtures";

afterEach(() => cleanup());

const cs = (uid: string, title: string, extra: Record<string, unknown> = {}) => ({
  case_study: {
    link_type: "Document",
    id: uid,
    uid,
    type: "case_study",
    url: `/producing/${uid}`,
    data: { title, thumbnail: img("", 1600, 900, `${uid}.jpg`) },
    ...extra,
  },
});

describe("CaseStudyGrid slice", () => {
  it("renders the eyebrow, the intro and one link per case study, in order", () => {
    const { getByRole, getAllByRole, getByText } = render(CaseStudyGrid, {
      props: {
        ...ctx,
        slice: slice("case_study_grid", {
          eyebrow: "Selected Case Studies & Franchises",
          intro: rt("Upstream creative production strategy."),
          case_studies: [cs("adidab", "All Day I Dream About Ball"), cs("wwe-2k", "WWE 2K")],
        }),
      },
    });
    expect(getByRole("heading", { name: "Selected Case Studies & Franchises" })).toBeTruthy();
    expect(getByText("Upstream creative production strategy.")).toBeTruthy();
    const links = getAllByRole("link").filter((a) =>
      a.getAttribute("href")?.startsWith("/producing/"),
    );
    expect(links.map((a) => [a.getAttribute("href"), a.textContent?.trim()])).toEqual([
      ["/producing/adidab", "All Day I Dream About Ball"],
      ["/producing/wwe-2k", "WWE 2K"],
    ]);
  });

  it("leaves out a broken or unrouted case study rather than drawing a dead card", () => {
    const { getAllByRole } = render(CaseStudyGrid, {
      props: {
        ...ctx,
        slice: slice("case_study_grid", {
          eyebrow: "",
          intro: [],
          case_studies: [
            cs("ho2k", "NBA House of 2K"),
            cs("gone", "Gone", { isBroken: true }),
            cs("nourl", "No url", { url: undefined }),
            { case_study: { link_type: "Document" } },
          ],
        }),
      },
    });
    expect(
      getAllByRole("link")
        .filter((a) => a.getAttribute("href")?.startsWith("/producing/"))
        .map((a) => a.getAttribute("href")),
    ).toEqual(["/producing/ho2k"]);
  });
});
