/** Page documents the site does not show, though Prismic still publishes them.
 *
 *  Nairobi's page left Julia's site on 2026-12-08 to become a second site of
 *  its own later (the operator: "remove nairobi's page and park it as a second
 *  site"). Its Prismic document stays published and untouched so that site can
 *  read it, so the code is what keeps it off this one: a parked page is not
 *  prerendered, not in the sitemap, links to it resolve home, and its address
 *  redirects home (reddoor-workspace decisions/2026-12-08-2135-jj-remove-nairobi.md).
 *
 *  A page is parked by its document id as well as its uid, so renaming its uid
 *  in Prismic does not un-park it. `scripts/check-parked-build.mjs` can only
 *  check uids: it fails a build that prerendered a parked address (a typed link
 *  to it would). A parked document reached under a renamed uid fails the
 *  prerender itself, in `routes/[[preview=preview]]/[uid]/+page.server.ts`
 *  (#102). A Prismic preview of a parked page lands on the home page too.
 *
 *  This is a deny-list over the shared `page` type: a NEW `page` document is on
 *  Julia's site the moment it is published. Content for the second site must
 *  get its own custom type, or be parked here before it is published. The
 *  parked Nairobi document is itself a `page`, and this park applies on every
 *  host, so a same-repo second site has to move it to its own type (or scope
 *  the park to Julia's host) before it can show it.
 *
 *  Un-parking a page: delete its uid and id here; put its nav link back in
 *  site-config.json; put its route back in package.json `reddoor.a11yRoutes`
 *  and in tests/smoke/routes.ts `SITE_ROUTES`; and delete the smoke test that
 *  asserts its 301 (tests/smoke/site.spec.ts). The unit tests that pin the
 *  park, the nav and focus-ring rows, and the fixtures that left with it are
 *  all in reddoorla/julia-johnson#100's diff: reverse what fits. The park's
 *  own guards came in #104: `scripts/check-parked-build.test.ts` takes its uid
 *  from this file and needs at least one, and the renamed-uid cases in
 *  `[uid]/page-server.test.ts` use Nairobi's id. With nothing left parked,
 *  delete both along with the check. */
// scripts/check-parked-build.mjs loads this file under plain Node, so it takes
// no imports and only erasable TypeScript syntax (no enum, no namespace).
export const PARKED_PAGE_UIDS: ReadonlySet<string> = new Set(["nairobi"]);
export const PARKED_PAGE_IDS: ReadonlySet<string> = new Set(["aw8QDBEAACgAgTb3"]);

/** An address: matched without case, since /Nairobi is the same page to a visitor. */
export const isParkedPage = (uid: string | null | undefined): boolean =>
  !!uid && PARKED_PAGE_UIDS.has(uid.toLowerCase());

/** A document: parked by id or by uid. */
export const isParkedDoc = (doc: { id?: string | null; uid?: string | null }): boolean =>
  (!!doc.id && PARKED_PAGE_IDS.has(doc.id)) || isParkedPage(doc.uid);
