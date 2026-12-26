import { error } from "@sveltejs/kit";
import { asText, NotFoundError, RepositoryNotFoundError } from "@prismicio/client";

import type { PageDocument } from "../../prismicio-types";
import { withDocumentLinks } from "$lib/cms-href";
import { pageMeta } from "$lib/page-meta";
import { linkResolver } from "$lib/prismicio";

/** The minimal client surface the loader needs — method syntax keeps the real
 *  `createClient()` return type assignable, and lets tests pass a stub. */
export type PageClient = {
  getByUID(type: "page", uid: string, params?: { fetchLinks?: string[] }): Promise<PageDocument>;
};

/** The fields a CaseStudyGrid card shows from each linked case study. A
 *  content relationship carries only id/uid/type unless the query asks. */
export const CASE_STUDY_LINK_FIELDS = ["case_study.title", "case_study.thumbnail"];

/** Answer 404 for a uid holding a backslash or a control character. Every
 *  document loader calls it before any query: no Prismic uid can hold one, and
 *  @prismicio/client does not escape `\` when it builds the query, so
 *  `/foo%5C` (uid `foo\`) would otherwise throw a ParsingError and answer 500.
 *  (Ported from reddoorla/reddoor-starter#262, 2026-12-16.) */
export function refuseBadUid(uid: string) {
  if (/[\\\p{Cc}]/u.test(uid)) error(404, "Page not found");
}

/** Whether Prismic said there is no such document. That, and nothing else, is
 *  a 404: an outage, a bad access token, a wrong repository name or a
 *  malformed response is rethrown by every document loader, so it surfaces as
 *  a 5xx at runtime and fails a prerender loudly instead of baking a false
 *  "Page not found" into the build. RepositoryNotFoundError extends
 *  NotFoundError but means "wrong repository name", not "no such page". */
export const isMiss = (err: unknown) =>
  err instanceof NotFoundError && !(err instanceof RepositoryNotFoundError);

/** Load one `page` document and the layout's head payload for it, with its
 *  document links resolved (see withDocumentLinks). A uid no page can hold and
 *  a genuine miss are 404s (refuseBadUid, isMiss); everything else stays loud.
 *
 *  (The route loaders answer 404 themselves on the placeholder repo before
 *  calling this, so an unconfigured clone still builds.) */
export async function loadPage(client: PageClient, uid: string) {
  refuseBadUid(uid);
  try {
    const page = withDocumentLinks(
      await client.getByUID("page", uid, { fetchLinks: CASE_STUDY_LINK_FIELDS }),
      linkResolver,
    );
    return { page, ...pageMeta(page.data, asText(page.data.title)) };
  } catch (err) {
    if (isMiss(err)) error(404, "Page not found");
    throw err;
  }
}
