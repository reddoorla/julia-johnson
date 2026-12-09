import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import Credits from "./index.svelte";
import { ctx, slice } from "../_test-fixtures";

afterEach(() => cleanup());

describe("Credits slice", () => {
  it("renders each role and name as a term and its description, in order", () => {
    const { container } = render(Credits, {
      props: {
        ...ctx,
        slice: slice("credits", {
          heading: "",
          credits: [
            { role: "Production Company", name: "Softspot World" },
            { role: "Director", name: "Tomas Whitmore" },
            { role: "", name: "" },
          ],
        }),
      },
    });
    const pairs = [...container.querySelectorAll("dl > div")].map((d) => [
      d.querySelector("dt")?.textContent,
      d.querySelector("dd")?.textContent,
    ]);
    expect(pairs).toEqual([
      ["Production Company", "Softspot World"],
      ["Director", "Tomas Whitmore"],
    ]);
  });

  // Named by her text as written: the heading may be set in capitals by a
  // text-transform, and Chrome folds those into a name from content (#36).
  it("names its heading by her text as written", () => {
    const { getByRole } = render(Credits, {
      props: {
        ...ctx,
        slice: slice("credits", {
          heading: "Quit Earth Campaign",
          credits: [{ role: "Director", name: "Tomas Whitmore" }],
        }),
      },
    });
    expect(getByRole("heading", { level: 2 }).getAttribute("aria-label")).toBe(
      "Quit Earth Campaign",
    );
  });
});
