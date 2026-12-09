import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import PhotoGrid from "./index.svelte";
import { ctx, img, slice } from "../_test-fixtures";
import { stubAnimate } from "../_test-fixtures";

beforeAll(stubAnimate);

beforeAll(() => {
  // jsdom has no showModal (as in Modal.test.ts).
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

const fixture = () =>
  slice("photo_grid", {
    heading: "",
    columns: "6",
    aspect: "portrait",
    photos: [
      { image: img("Nairobi asleep on a rug", 1200, 1500, "a.jpg"), caption: "" },
      { image: img("Nairobi at the beach", 1200, 1500, "b.jpg"), caption: "" },
      { image: img("Nairobi in the snow", 1200, 1500, "c.jpg"), caption: "" },
    ],
  });

const dialog = (c: HTMLElement) => c.ownerDocument.querySelector("dialog")!;
const shown = (c: HTMLElement) => dialog(c).querySelector("figure img")?.getAttribute("alt");

describe("PhotoGrid slice", () => {
  it("renders one button per photo, named by the photo's alt text", () => {
    const { getAllByRole } = render(PhotoGrid, { props: { ...ctx, slice: fixture() } });
    expect(
      getAllByRole("button", { name: /^Open larger:/ }).map((b) => b.getAttribute("aria-label")),
    ).toEqual([
      "Open larger: Nairobi asleep on a rug",
      "Open larger: Nairobi at the beach",
      "Open larger: Nairobi in the snow",
    ]);
  });

  it("opens the clicked photo in a named dialog", async () => {
    const { getAllByRole, container } = render(PhotoGrid, { props: { ...ctx, slice: fixture() } });
    await fireEvent.click(getAllByRole("button", { name: /^Open larger:/ })[1]);
    expect(dialog(container).hasAttribute("open")).toBe(true);
    expect(dialog(container).getAttribute("aria-label")).toBe("Photo viewer");
    expect(shown(container)).toBe("Nairobi at the beach");
  });

  it("steps with the arrow keys and wraps at both ends", async () => {
    const { getAllByRole, container } = render(PhotoGrid, { props: { ...ctx, slice: fixture() } });
    await fireEvent.click(getAllByRole("button", { name: /^Open larger:/ })[2]);
    await fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(shown(container)).toBe("Nairobi asleep on a rug");
    await fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(shown(container)).toBe("Nairobi in the snow");
    await fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(shown(container)).toBe("Nairobi at the beach");
  });

  it("steps with the Previous and Next buttons too", async () => {
    const { getAllByRole, getByRole, container } = render(PhotoGrid, {
      props: { ...ctx, slice: fixture() },
    });
    await fireEvent.click(getAllByRole("button", { name: /^Open larger:/ })[0]);
    await fireEvent.click(getByRole("button", { name: "Next photo", hidden: true }));
    expect(shown(container)).toBe("Nairobi at the beach");
    await fireEvent.click(getByRole("button", { name: "Previous photo", hidden: true }));
    expect(shown(container)).toBe("Nairobi asleep on a rug");
  });

  it("ignores the arrow keys while the viewer is closed", async () => {
    const { container } = render(PhotoGrid, { props: { ...ctx, slice: fixture() } });
    await fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(dialog(container).hasAttribute("open")).toBe(false);
  });

  it("falls back to a numbered name when a photo has no alt text", () => {
    const s = slice("photo_grid", {
      heading: "",
      columns: "2",
      aspect: "original",
      photos: [{ image: img(""), caption: "" }],
    });
    const { getByRole } = render(PhotoGrid, { props: { ...ctx, slice: s } });
    expect(getByRole("button", { name: "Open larger: Photo 1 of 1" })).toBeTruthy();
  });

  // "original" keeps each photo's shape in justified rows. Since option C
  // (2026-12-08) no photo opens alone unless the editor makes it a feature.
  const uncropped = (firstSize?: string) =>
    slice("photo_grid", {
      heading: "",
      columns: "4",
      aspect: "original",
      photos: [
        { image: img("first", 1600, 1067, "1.jpg"), caption: "", size: firstSize },
        { image: img("second", 1200, 1500, "2.jpg"), caption: "" },
        { image: img("third", 1200, 1500, "3.jpg"), caption: "" },
        { image: img("fourth", 1600, 1067, "4.jpg"), caption: "" },
      ],
    });
  // The items that share a row with the named photo, by their names.
  const rowOf = (getByRole: (r: string, o: object) => HTMLElement, alt: string) => {
    // listitem → its phone line → its row
    const item = getByRole("button", { name: `Open larger: ${alt}` }).closest("[role=listitem]")!;
    return [...item.parentElement!.parentElement!.querySelectorAll("[role=listitem] button")].map(
      (b) => b.getAttribute("aria-label"),
    );
  };

  it("shares a landscape first photo's row with the next, and keeps every photo", () => {
    const { getAllByRole, getByRole } = render(PhotoGrid, {
      props: { ...ctx, slice: uncropped() },
    });
    expect(getAllByRole("listitem")).toHaveLength(4);
    expect(rowOf(getByRole, "first").length).toBeGreaterThan(1);
  });

  it("gives a photo the editor marks as a feature a row of its own", () => {
    const { getByRole } = render(PhotoGrid, { props: { ...ctx, slice: uncropped("feature") } });
    expect(rowOf(getByRole, "first")).toEqual(["Open larger: first"]);
  });

  it("lets two landscapes share a row", () => {
    const s = slice("photo_grid", {
      heading: "",
      columns: "4",
      aspect: "original",
      photos: [
        { image: img("wide", 1600, 1067, "1.jpg"), caption: "" },
        { image: img("other", 1600, 1067, "2.jpg"), caption: "" },
      ],
    });
    const { getByRole } = render(PhotoGrid, { props: { ...ctx, slice: s } });
    expect(rowOf(getByRole, "wide")).toContain("Open larger: other");
  });

  // On a phone two photos share a line only when their ratios are within
  // 1.45× of each other: beside a 2.5 panorama a 1.25 landscape would get a
  // third of the line.
  it("gives a landscape and a panorama a phone line each, and two like landscapes one", () => {
    const lines = (ratios: [number, number][]) => {
      const s = slice("photo_grid", {
        heading: "",
        columns: "4",
        aspect: "original",
        photos: ratios.map(([w, h], i) => ({
          image: img(`p${i}`, w, h, `${i}.jpg`),
          caption: "",
        })),
      });
      const { container } = render(PhotoGrid, { props: { ...ctx, slice: s } });
      const counts = [...container.querySelectorAll(".media-line")].map(
        (l) => l.querySelectorAll("[role=listitem]").length,
      );
      cleanup();
      return counts;
    };
    expect(
      lines([
        [1250, 1000],
        [2500, 1000],
      ]),
    ).toEqual([1, 1]);
    expect(
      lines([
        [1500, 1000],
        [1780, 1000],
      ]),
    ).toEqual([2]);
  });

  // Named by her text as written: the heading may be set in capitals by a
  // text-transform, and Chrome folds those into a name from content (#36).
  it("names its heading by her text as written", () => {
    const { getByRole } = render(PhotoGrid, {
      props: {
        ...ctx,
        slice: slice("photo_grid", {
          ...(fixture() as { primary: Record<string, unknown> }).primary,
          heading: "Quit Earth Campaign",
        }),
      },
    });
    expect(getByRole("heading", { level: 2 }).getAttribute("aria-label")).toBe(
      "Quit Earth Campaign",
    );
  });
});
