import type { Handle } from "@sveltejs/kit/hooks";
import { isCmsFramedRoute, widenFrameAncestors } from "$lib/security/cms-framing";
import { FIRST_VISIT_PLACEHOLDER, FIRST_VISIT_SCRIPT } from "$lib/intro/first-visit-script.js";

// The first-visit intro's pre-paint decision (src/lib/intro/first-visit-script.js),
// in place of its placeholder in app.html's <head>. Prerendered pages pass
// through here too, so the home page carries it.
const firstVisitTag = `<script>${FIRST_VISIT_SCRIPT}</script>`;
const withFirstVisit = ({ html }: { html: string }) =>
  html.replace(FIRST_VISIT_PLACEHOLDER, firstVisitTag);

export const handle: Handle = async ({ event, resolve }) => {
  const response = await resolve(event, { transformPageChunk: withFirstVisit });
  const cmsFramed = isCmsFramedRoute(event.route.id);

  response.headers.set("X-Content-Type-Options", "nosniff");
  if (cmsFramed) {
    response.headers.delete("X-Frame-Options");
    const policy = response.headers.get("Content-Security-Policy");
    if (policy) response.headers.set("Content-Security-Policy", widenFrameAncestors(policy));
  } else {
    response.headers.set("X-Frame-Options", "SAMEORIGIN");
  }
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");

  return response;
};
