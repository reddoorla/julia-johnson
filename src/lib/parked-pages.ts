/** Page documents the site does not show, though Prismic still publishes them.
 *
 *  Nairobi's page left Julia's site on 2026-12-08 to become a second site of
 *  its own later (the operator: "remove nairobi's page and park it as a second
 *  site"). Its Prismic document stays published and untouched so that site can
 *  read it, so the code is what keeps it off this one: a parked uid is not
 *  prerendered, not in the sitemap, and its address redirects home
 *  (reddoor-workspace decisions/2026-12-08-2135-jj-remove-nairobi.md).
 *
 *  A Prismic preview of a parked page lands on the home page too, since the
 *  preview resolves through `linkResolver`. `scripts/check-parked-build.mjs`
 *  fails a build that prerendered one (a typed link to its address would).
 *
 *  Un-parking a page is deleting its uid here and adding its nav link back. */
// scripts/check-parked-build.mjs loads this file under plain Node, so it takes
// no imports and only erasable TypeScript syntax (no enum, no namespace).
export const PARKED_PAGE_UIDS: ReadonlySet<string> = new Set(["nairobi"]);

export const isParkedPage = (uid: string | null | undefined): boolean =>
  !!uid && PARKED_PAGE_UIDS.has(uid);
