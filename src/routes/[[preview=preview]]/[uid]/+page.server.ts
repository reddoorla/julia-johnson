import { error, redirect } from "@sveltejs/kit";
import { building } from "$app/env";

import { loadPage } from "$lib/page-load";
import { isParkedDoc, isParkedPage } from "$lib/parked-pages";
import { createClient, isPlaceholderRepo } from "$lib/prismicio";

export async function load({ params, fetch, cookies }) {
  if (params.uid === "home") redirect(308, "/");
  // A parked page is still published in Prismic but is not on this site; its
  // address goes home (see $lib/parked-pages). Checked before the CMS is asked.
  if (isParkedPage(params.uid)) redirect(301, "/");

  // See the root route: an unconfigured template answers 404 rather than
  // asking a repository that does not exist.
  if (isPlaceholderRepo) error(404, "Page not found");

  const data = await loadPage(createClient({ fetch, cookies }), params.uid);
  // A parked document whose uid was renamed in Prismic is still parked.
  if (isParkedDoc(data.page)) {
    // The prerender only reaches it by following a link to the new uid. A
    // redirect there would be written as a 200 meta-refresh file that Netlify
    // serves before the function, and scripts/check-parked-build.mjs, which
    // knows only the parked uids, could not see it. So fail the build
    // (reddoorla/julia-johnson#102). Kit logs a 500 only as its status, path
    // and referrer (sveltekit.config.js `handleHttpError`), never the error's
    // message, so the reason is printed here first.
    if (building) {
      const reason = `/${data.page.uid} is a parked page (its uid was renamed in Prismic); remove the link to it`;
      console.error(`parked page: ${reason}`);
      error(500, reason);
    }
    redirect(301, "/");
  }
  return data;
}

// Prerender every page document at its real route. "home" renders at "/" via
// the root route, so it is excluded here. Empty on an unconfigured starter so
// `pnpm build` succeeds before the Prismic repo is wired. (No SvelteKit
// `fetch` here — `entries()` has no request event; the client falls back to
// global fetch, which is fine at build time.)
export async function entries() {
  if (isPlaceholderRepo) return [];

  const pages = await createClient().getAllByType("page");
  return pages
    .filter((page) => page.uid !== "home" && !isParkedDoc(page))
    .map((page) => ({ uid: page.uid }));
}
