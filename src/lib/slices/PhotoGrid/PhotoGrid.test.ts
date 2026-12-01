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
});
