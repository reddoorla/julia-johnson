import { error } from "@sveltejs/kit";
import { NotFoundError, RepositoryNotFoundError } from "@prismicio/client";

import type { CaseStudyDocument, PageDocument } from "../../prismicio-types";
import { withDocumentLinks } from "$lib/cms-href";
import { CASE_STUDY_LINK_FIELDS } from "$lib/page-load";
import { linkResolver } from "$lib/prismicio";

/** The Producing page's uid. Its CaseStudyGrid is the one list of case
 *  studies, and its order is what Previous and Next follow — not dates. */
export const PRODUCING_UID = "producing";

export type CaseStudyClient = {
  getByUID(type: "case_study", uid: string): Promise<CaseStudyDocument>;
  getByUID(type: "page", uid: string, params?: { fetchLinks?: string[] }): Promise<PageDocument>;
};

export type Neighbour = { href: string; title: string } | null;

type Ref = { uid: string; title: string };

/** Every case study the Producing page lists, in its order, from every
 *  CaseStudyGrid on it. A broken (unpublished or deleted) link is skipped. */
export function caseStudyOrder(producing: PageDocument | null): Ref[] {
  if (!producing) return [];
  const out: Ref[] = [];
  for (const slice of producing.data.slices ?? []) {
    if (slice.slice_type !== "case_study_grid") continue;
    for (const row of slice.primary.case_studies ?? []) {
      const link = row.case_study as {
        link_type?: string;
        uid?: string;
        type?: string;
        isBroken?: boolean;
        data?: { title?: string | null };
      };
      if (link?.link_type !== "Document" || link.type !== "case_study") continue;
      if (link.isBroken || !link.uid) continue;
      if (out.some((r) => r.uid === link.uid)) continue;
      out.push({ uid: link.uid, title: link.data?.title || link.uid });
    }
  }
  return out;
}

/** The case studies either side of `uid` in the Producing order. The ends do
 *  not wrap: the first has no Previous and the last no Next, as on the
 *  Squarespace site. */
export function neighbours(order: Ref[], uid: string): { prev: Neighbour; next: Neighbour } {
  const i = order.findIndex((r) => r.uid === uid);
  if (i === -1) return { prev: null, next: null };
  const at = (j: number): Neighbour =>
    order[j] ? { href: `/producing/${order[j].uid}`, title: order[j].title } : null;
  return { prev: at(i - 1), next: at(i + 1) };
}

const isMiss = (err: unknown) =>
  err instanceof NotFoundError && !(err instanceof RepositoryNotFoundError);

/** One case study, its head payload, and its neighbours. Same error contract
 *  as loadPage: only a genuine miss is a 404; everything else stays loud. A
 *  missing Producing page is a miss too, and only costs the neighbours. A uid
 *  holding a backslash or a control character is a 404 before any query, as
 *  in loadPage (`/producing/foo%5C` answered 500 before, P1-145). */
export async function loadCaseStudy(client: CaseStudyClient, uid: string) {
  if (/[\\\p{Cc}]/u.test(uid)) error(404, "Page not found");
  let doc: CaseStudyDocument;
  try {
    doc = withDocumentLinks(await client.getByUID("case_study", uid), linkResolver);
  } catch (err) {
    if (isMiss(err)) error(404, "Page not found");
    throw err;
  }
  let producing: PageDocument | null = null;
  try {
    producing = await client.getByUID("page", PRODUCING_UID, {
      fetchLinks: CASE_STUDY_LINK_FIELDS,
    });
  } catch (err) {
    if (!isMiss(err)) throw err;
  }
  return {
    page: doc,
    ...neighbours(caseStudyOrder(producing), uid),
    title: doc.data.title ?? "",
    meta_title: doc.data.meta_title,
    meta_description: doc.data.meta_description,
    meta_image: doc.data.meta_image?.url,
    meta_image_alt: doc.data.meta_image?.alt ?? undefined,
  };
}
