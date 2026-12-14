import { expect, test, type Page } from "@playwright/test";
import { readGateServer } from "@reddoorla/maintenance/configs/playwright-a11y";
import {
  FIRST_VISIT_SCRIPT,
  INTRO_ATTR,
  INTRO_STATE,
} from "../../src/lib/intro/first-visit-script.js";

// The two inline head scripts, the first-visit intro's and the theme's, must
// sit after %sveltekit.head% in src/app.html, so the CSP <meta> on a
// prerendered page (home is one) governs them. Before it, a script runs
// whatever its hash (reddoorla/julia-johnson#51 review, round 3; #59). Under
// `vite dev` the policy is a header, which governs the script wherever it
// sits, so this only means something against a build: it skips unless the
// shared config serves one (REDDOOR_GATE_SERVER=preview, or
// `reddoor.gateServer: "preview"`). Scaffold tier, run on demand:
//   REDDOOR_GATE_SERVER=preview pnpm exec playwright test tests/interaction/head-scripts-csp.spec.ts

const fromEnv = process.env.REDDOOR_GATE_SERVER;
const previewing =
  (fromEnv === "preview" || fromEnv === "dev" ? fromEnv : readGateServer(process.cwd())) ===
  "preview";

type Seen = { violations: string[]; intro: string | null; theme: string | null };

// What the head scripts did, recorded as they did it: the app takes the page
// over afterwards and may set the same attributes itself.
async function watch(page: Page) {
  await page.addInitScript(
    ({ introAttr }) => {
      const seen = { violations: [] as string[], intro: null as string | null, theme: null };
      (window as unknown as { __seen: typeof seen }).__seen = seen;
      document.addEventListener("securitypolicyviolation", (e) =>
        seen.violations.push(e.violatedDirective),
      );
      new MutationObserver((records) => {
        for (const r of records) {
          const el = r.target as Element;
          if (el !== document.documentElement) continue;
          if (r.attributeName === introAttr && seen.intro === null)
            seen.intro = el.getAttribute(introAttr);
          if (r.attributeName === "data-theme" && seen.theme === null)
            (seen as { theme: string | null }).theme = el.getAttribute("data-theme");
        }
      }).observe(document, { attributes: true, subtree: true });
    },
    { introAttr: INTRO_ATTR },
  );
}

// One byte of each script changed, and nothing it does: a letter in a
// variable name the intro's catch never reads, and one in a comment of the
// theme script. Were either run, it would still do its work.
const edits = {
  intro: (html: string) => {
    const changed = FIRST_VISIT_SCRIPT.replace("catch(e){}", "catch(f){}");
    expect(changed).not.toBe(FIRST_VISIT_SCRIPT);
    return html.replace(FIRST_VISIT_SCRIPT, changed);
  },
  theme: (html: string) => html.replace("// The toggles render", "// the toggles render"),
};

async function load(page: Page, edit?: (html: string) => string) {
  await watch(page);
  await page.addInitScript(() => localStorage.setItem("jj-theme", "day"));
  if (edit) {
    await page.route(
      (url) => url.pathname === "/",
      async (route) => {
        const response = await route.fetch();
        const html = await response.text();
        const body = edit(html);
        // Positive evidence that the byte changed, so a refusal is the
        // policy's and not a script that was never there.
        expect(body).not.toBe(html);
        await route.fulfill({ response, body });
      },
    );
  }
  await page.goto("/", { waitUntil: "load" });
  return page.evaluate(() => (window as unknown as { __seen: Seen }).__seen);
}

test.describe("on a build, the CSP <meta> governs the head scripts on /", () => {
  test.skip(
    !previewing,
    "the policy is a <meta> only on a build: run with REDDOOR_GATE_SERVER=preview",
  );

  test("as built, both scripts run and nothing is refused", async ({ page }) => {
    const seen = await load(page);
    expect(seen.violations).toEqual([]);
    expect(seen.intro).toBe(INTRO_STATE.marked);
    expect(seen.theme).toBe("day");
  });

  test("the intro's script with one byte changed is refused", async ({ page }) => {
    const seen = await load(page, edits.intro);
    expect(seen.violations.some((d) => d.startsWith("script-src"))).toBe(true);
    expect(seen.intro).toBeNull();
    // The theme script, untouched, still ran: the refusal is the one script's.
    expect(seen.theme).toBe("day");
  });

  test("the theme's script with one byte changed is refused", async ({ page }) => {
    const seen = await load(page, edits.theme);
    expect(seen.violations.some((d) => d.startsWith("script-src"))).toBe(true);
    expect(seen.theme).toBeNull();
    expect(seen.intro).toBe(INTRO_STATE.marked);
  });
});
