// Fails the build when a parked uid was written as a static file. (A page
// parked only by its id, under a renamed uid, is outside what it can see; the
// prerender fails on that one instead, in [uid]/+page.server.ts, #102.)
//
// A parked page ($lib/parked-pages) must reach the server function, which
// answers its address with a 301 home. If the prerender crawler ever follows a
// link to that address (a web link typed as "/nairobi" in Prismic, say), it
// writes a meta-refresh page there, and Netlify serves a static file before the
// function and before any redirect rule: the address would answer 200. Run
// after `vite build`, so a Netlify deploy, including one a Prismic publish
// starts without CI, fails and keeps the last good deploy instead.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PARKED_PAGE_UIDS } from "../src/lib/parked-pages.ts";

const out = process.argv[2] ?? "build";
// An absence proves nothing if this is not the build's output: require the
// version file SvelteKit writes on every build (an unwired placeholder clone
// prerenders no home page, so index.html would not do).
const marker = join(out, "_app", "version.json");
if (!existsSync(marker)) {
  console.error(`check-parked-build: no ${marker}, so ${out}/ is not the build output`);
  process.exit(1);
}
// Names are compared without case: the server matches a parked address in any
// case, so a typed "/Nairobi" link would be crawled into build/Nairobi.html.
const parked = new Set([...PARKED_PAGE_UIDS].flatMap((uid) => [uid, `${uid}.html`]));
const written = readdirSync(out)
  .filter((name) => parked.has(name.toLowerCase()))
  .map((name) => join(out, name));
if (written.length > 0) {
  console.error(
    `check-parked-build: a parked page was prerendered, so it would answer 200 instead of its 301:\n  ${written.join("\n  ")}\nFind the link the crawler followed to it and remove it.`,
  );
  process.exit(1);
}
console.log(`check-parked-build: no parked page in ${out}/ (${[...PARKED_PAGE_UIDS].join(", ")})`);
