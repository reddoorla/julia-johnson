import { describe, expect, it } from "vitest";
import pkg from "../package.json" with { type: "json" };
import { INTRO_SEEN_KEY } from "../src/lib/intro/first-visit-script.js";

// The a11y gate opens "/" as a first-time visitor and meets the intro, with
// home hidden under it, where axe looks at nothing (#58). Its second "/" entry
// marks the intro as seen. JSON cannot import the key, so a renamed key would
// have the gate scan the intro twice and stay green.
describe("the a11y gate's two entries for home", () => {
  it("scans the intro, then home as a returning visitor sees it", () => {
    const home = pkg.reddoor.a11yRoutes.filter(
      (r) => r === "/" || (typeof r === "object" && r.path === "/"),
    );
    expect(home).toEqual(["/", { path: "/", localStorage: { [INTRO_SEEN_KEY]: "1" } }]);
  });
});
