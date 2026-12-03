import { isHttpError } from "@sveltejs/kit";
import { isFilled, type ImageField } from "@prismicio/client";

import type { CaseStudyDocument, PageDocument } from "../../prismicio-types";
import { caseStudyOrder, PRODUCING_UID } from "$lib/case-study-load";
import { loadPage, type PageClient } from "$lib/page-load";
import { stillsOf, type Still } from "$lib/project-stills";

// The home page shows the work first (Julia's notes, 2026-12-03: "ideally
// people wouldnt have to scroll endlessly to review stuff"). The projects are
// her case studies, in the Producing page's order, each with its cover and
// its stills, so the home page is laid out in code from content she already
// edits: no new Prismic field.

export interface HomeProject {
  href: string;
  uid: string;
  title: string;
  thumbnail: (ImageField & { url: string }) | null;
  stills: Still[];
}

export type HomeClient = PageClient & {
  getAllByType(type: "case_study"): Promise<CaseStudyDocument[]>;
};

/** The case studies in the Producing grid's order; one the grid does not
 *  list stays off the home page, as it is off Producing. */
export function homeProjects(
  producing: PageDocument | null,
  studies: readonly CaseStudyDocument[],
): HomeProject[] {
  const byUid = new Map(studies.map((s) => [s.uid, s]));
  return caseStudyOrder(producing).flatMap(({ uid, title }) => {
    const doc = byUid.get(uid);
    if (!doc) return [];
    const thumb = doc.data.thumbnail;
    return [
      {
        href: `/producing/${uid}`,
        uid,
        title: doc.data.title || title,
        thumbnail: isFilled.image(thumb) ? (thumb as HomeProject["thumbnail"]) : null,
        stills: stillsOf(doc.data.slices),
      },
    ];
  });
}

/** The home page document, and her projects for the work on it. A missing
 *  Producing page costs only the projects; the home page's own errors keep
 *  loadPage's contract. */
export async function loadHome(client: HomeClient) {
  const home = await loadPage(client, "home");
  // A page that is missing costs only its part; an outage stays loud.
  const orNull = (uid: string) =>
    loadPage(client, uid).then(
      (p) => p.page as PageDocument,
      (err) => {
        if (isHttpError(err, 404)) return null;
        throw err;
      },
    );
  const [producing, nairobi, studies] = await Promise.all([
    orNull(PRODUCING_UID),
    orNull(NAIROBI_UID),
    client.getAllByType("case_study"),
  ]);
  return {
    ...home,
    projects: homeProjects(producing, studies),
    // Her Nairobi page, on the sheet by its first photo.
    nairobiCover: stillsOf(nairobi?.data.slices)[0]?.image ?? null,
  };
}

/** Her own photo project, a page of its own, not a case study. */
export const NAIROBI_UID = "nairobi";
