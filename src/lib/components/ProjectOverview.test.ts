import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { tick } from "svelte";
import ProjectOverview from "./ProjectOverview.svelte";
import type { Still } from "$lib/project-stills";

beforeAll(() => {
  // jsdom has no showModal (as in PhotoViewer.test.ts).
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function () {
      this.setAttribute("open", "");
    };
    HTMLDialogElement.prototype.close = function () {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    };
  }
});
afterEach(() => cleanup());

const still = (n: number, alt: string | null = `Still number ${n}`): Still => ({
  image: {
    url: `https://images.prismic.io/x/${n}.jpg`,
    alt,
    copyright: null,
    dimensions: { width: n % 2 ? 1500 : 800, height: 1000 },
    id: `${n}`,
    edit: { x: 0, y: 0, zoom: 1, background: "" },
  } as Still["image"],
  caption: null,
});
const stills = [still(1), still(2), still(3, null), still(4)];
const dialog = () => document.querySelector("dialog")!;
const shown = () => dialog().querySelector("figure img")?.getAttribute("alt");

describe("ProjectOverview", () => {
  it("shows every still at once, each a button that opens it full screen", () => {
    const { getAllByRole } = render(ProjectOverview, { props: { stills, title: "Borderlands 4" } });
    const buttons = getAllByRole("button", { name: /^View full screen/ });
    expect(buttons).toHaveLength(stills.length);
    for (const b of buttons) expect(b.getAttribute("aria-haspopup")).toBe("dialog");
  });

  it("names the section by its count and the project", () => {
    const { getByRole } = render(ProjectOverview, { props: { stills, title: "Borderlands 4" } });
    expect(getByRole("region").getAttribute("aria-labelledby")).toBeTruthy();
    expect(getByRole("heading", { level: 2 }).textContent).toMatch(/4 stills.*Borderlands 4/);
  });

  it("opens the viewer on the still that was picked, not the first", async () => {
    const { getAllByRole } = render(ProjectOverview, { props: { stills, title: "Borderlands 4" } });
    await fireEvent.click(getAllByRole("button", { name: /^View full screen/ })[1]);
    await tick();
    expect(dialog().hasAttribute("open")).toBe(true);
    expect(shown()).toBe("Still number 2");
  });

  it("gives a still with no alt text a numbered name, on the tile and in the viewer", async () => {
    const { getAllByRole } = render(ProjectOverview, { props: { stills, title: "Borderlands 4" } });
    const third = getAllByRole("button", { name: /^View full screen/ })[2];
    expect(third.getAttribute("aria-label")).toMatch(/Still 3 of 4/);
    await fireEvent.click(third);
    await tick();
    expect(shown()).toBe("Still 3 of 4");
  });
});
