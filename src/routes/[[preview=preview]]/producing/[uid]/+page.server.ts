import { error } from "@sveltejs/kit";

import { loadCaseStudy, type CaseStudyClient } from "$lib/case-study-load";
import { createClient, isPlaceholderRepo } from "$lib/prismicio";

export async function load({ params, fetch, cookies }) {
  // As the [uid] route: an unconfigured template answers 404 rather than
  // asking a repository that does not exist.
  if (isPlaceholderRepo) error(404, "Page not found");
  return loadCaseStudy(createClient({ fetch, cookies }) as CaseStudyClient, params.uid);
}

// Prerender every case study at /producing/<uid>. Empty on an unconfigured
// starter so `pnpm build` succeeds before the Prismic repo is wired.
export async function entries() {
  if (isPlaceholderRepo) return [];
  const docs = await createClient().getAllByType("case_study");
  return docs.map((doc) => ({ uid: doc.uid }));
}
