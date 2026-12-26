import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { tick } from "svelte";
import PhotoViewer from "./PhotoViewer.svelte";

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

const photos = [
  { src: "a.jpg", alt: "Nairobi asleep on a rug", caption: "On the rug" },
  { src: "b.jpg", alt: "Nairobi at the beach" },
  { src: "c.jpg", alt: "Nairobi in the snow" },
];
const dialog = () => document.querySelector("dialog")!;
const shown = () => dialog().querySelector("figure img")?.getAttribute("alt");
const isOpen = () => dialog().hasAttribute("open");

// jsdom has no PointerEvent constructor; a MouseEvent carrying the fields the
// swipe action reads stands in.
function drag(node: Element, fromX: number, toX: number) {
  for (const [type, x] of [
    ["pointerdown", fromX],
    ["pointerup", toX],
  ] as const) {
    const e = new MouseEvent(type, { clientX: x, clientY: 0, bubbles: true });
    Object.assign(e, { pointerId: 1, isPrimary: true, pointerType: "touch" });
    node.dispatchEvent(e);
  }
}

describe("PhotoViewer", () => {
  it("opens on the photo it is given, named, with a counter and that photo's caption", async () => {
    render(PhotoViewer, { props: { photos, open: true, index: 0 } });
    await tick();
    expect(isOpen()).toBe(true);
    expect(dialog().getAttribute("aria-label")).toBe("Photo viewer");
    expect(shown()).toBe("Nairobi asleep on a rug");
    // The position, not its visible format (a design value).
    expect(dialog().querySelector("[aria-live] [aria-hidden]")?.textContent).toMatch(
      /(^|\D)1\D+3(\D|$)/,
    );
    expect(dialog().querySelector("figcaption")?.textContent?.trim()).toBe("On the rug");
  });

  it("announces each photo's description with its number, and describes the dialog with it", async () => {
    render(PhotoViewer, { props: { photos, open: true } });
    await tick();
    const status = document.getElementById(dialog().getAttribute("aria-describedby")!)!;
    expect(status.getAttribute("aria-live")).toBe("polite");
    expect(status.textContent).toContain("1 of 3, Nairobi asleep on a rug");
    await fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(status.textContent).toContain("2 of 3, Nairobi at the beach");
  });

  it("leaves modified arrow keys (Alt+Left is Back) to the browser", async () => {
    render(PhotoViewer, { props: { photos, open: true } });
    await tick();
    await fireEvent.keyDown(window, { key: "ArrowLeft", altKey: true });
    expect(shown()).toBe("Nairobi asleep on a rug");
  });

  it("renders no photo while closed, so nothing downloads unseen", async () => {
    render(PhotoViewer, { props: { photos, open: false } });
    await tick();
    expect(dialog().querySelector("img")).toBeNull();
  });

  it("opens with focus on Next, not on the ✕", async () => {
    render(PhotoViewer, { props: { photos, open: true } });
    await tick();
    await tick();
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Next photo");
  });

  it("pages with the arrow keys, the buttons and a swipe, wrapping at both ends", async () => {
    const { getByRole } = render(PhotoViewer, { props: { photos, open: true, index: 2 } });
    await tick();
    await fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(shown()).toBe("Nairobi asleep on a rug");
    await fireEvent.click(getByRole("button", { name: "Previous photo", hidden: true }));
    expect(shown()).toBe("Nairobi in the snow");
    drag(dialog().querySelector("figure")!, 300, 100);
    await tick();
    expect(shown()).toBe("Nairobi asleep on a rug");
    drag(dialog().querySelector("figure")!, 100, 300);
    await tick();
    expect(shown()).toBe("Nairobi in the snow");
  });

  // One photo has nowhere to page to, so a reader part-way down its caption
  // stays there (reddoorla/julia-johnson#131).
  it("leaves the scroll alone when a single photo is swiped", async () => {
    render(PhotoViewer, { props: { photos: photos.slice(0, 1), open: true } });
    await tick();
    dialog().scrollTop = 50;
    drag(dialog().querySelector("figure")!, 300, 100);
    expect(dialog().scrollTop).toBe(50);
  });

  it("closes from the ✕ and from the dark around the photo, but not from the photo", async () => {
    render(PhotoViewer, { props: { photos, open: true } });
    await tick();
    const img = dialog().querySelector("figure img")!;
    const stage = img.parentElement!; // the dark beside the photo
    const press = async (down: Element, up: Element, click: Element) => {
      await fireEvent.pointerDown(down);
      await fireEvent.pointerUp(up);
      await fireEvent.click(click);
    };
    await press(img, img, img);
    expect(isOpen()).toBe(true);
    // A slip across the photo's edge, either way, lands its click on the
    // stage (the common ancestor) and is not a dismissal.
    await press(img, stage, stage);
    expect(isOpen()).toBe(true);
    await press(stage, img, stage);
    expect(isOpen()).toBe(true);
    await press(stage, stage, stage);
    expect(isOpen()).toBe(false);

    cleanup();
    render(PhotoViewer, { props: { photos, open: true } });
    await tick();
    await fireEvent.click(dialog().querySelector('button[aria-label="Close"]')!);
    expect(isOpen()).toBe(false);
  });

  it("locks the page's scroll while open and gives it back on close", async () => {
    const { rerender } = render(PhotoViewer, { props: { photos, open: true } });
    await tick();
    expect(document.body.style.overflow).toBe("hidden");
    await rerender({ photos, open: false });
    expect(document.body.style.overflow).toBe("");
  });

  /** A dialog that scrolls, as on a short screen with a caption: jsdom lays
   *  nothing out. Returns the scrolls asked for. */
  const scrolling = () => {
    const asked: number[] = [];
    const d = dialog();
    Object.defineProperty(d, "scrollHeight", { value: 900, configurable: true });
    Object.defineProperty(d, "clientHeight", { value: 200, configurable: true });
    d.scrollBy = ((o: ScrollToOptions) => asked.push(o.top!)) as typeof d.scrollBy;
    return asked;
  };

  // reddoorla/julia-johnson#134
  it.each([
    ["Ctrl+End", { key: "End", ctrlKey: true }, 1],
    ["Ctrl+Home", { key: "Home", ctrlKey: true }, -1],
    ["Cmd+Down", { key: "ArrowDown", metaKey: true }, 1],
    ["Cmd+Up", { key: "ArrowUp", metaKey: true }, -1],
  ])("%s on a control scrolls a captioned photo to that end", async (_name, key, way) => {
    render(PhotoViewer, { props: { photos, open: true } });
    await tick();
    const asked = scrolling();
    await fireEvent.keyDown(dialog().querySelector('[aria-label="Next photo"]')!, key);
    expect(asked.map(Math.sign)).toEqual([way]);
    expect(Math.abs(asked[0])).toBeGreaterThanOrEqual(700);
  });

  it.each([
    ["Ctrl+Down", { key: "ArrowDown", ctrlKey: true }],
    ["Ctrl+PageDown, the next browser tab", { key: "PageDown", ctrlKey: true }],
    ["Alt+Home, the browser's home page", { key: "Home", altKey: true }],
    ["Shift+End", { key: "End", shiftKey: true }],
  ])("leaves %s to the browser", async (_name, key) => {
    render(PhotoViewer, { props: { photos, open: true } });
    await tick();
    const asked = scrolling();
    const next = dialog().querySelector('[aria-label="Next photo"]')!;
    // fireEvent returns false when the press was prevented.
    expect(await fireEvent.keyDown(next, key)).toBe(true);
    expect(asked).toEqual([]);
  });

  it("shows one photo without arrows, and the arrow keys leave it alone", async () => {
    render(PhotoViewer, { props: { photos: photos.slice(0, 1), open: true } });
    await tick();
    expect(dialog().querySelector('[aria-label="Next photo"]')).toBeNull();
    await fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(shown()).toBe("Nairobi asleep on a rug");
  });

  // reddoorla/julia-johnson#11: the native restore gave focus back to the
  // tile that opened the viewer, wherever the visitor had paged to.
  it("on close, gives focus to what the caller names for the photo on show", async () => {
    const tiles = photos.map(() => document.body.appendChild(document.createElement("button")));
    const asked: number[] = [];
    render(PhotoViewer, {
      props: {
        photos,
        open: true,
        index: 0,
        focusOnClose: (i: number) => (asked.push(i), tiles[i]),
      },
    });
    await tick();
    await fireEvent.keyDown(window, { key: "ArrowRight" });
    await fireEvent.keyDown(window, { key: "ArrowRight" });
    await fireEvent.click(dialog().querySelector('button[aria-label="Close"]')!);
    await tick();
    expect(asked).toEqual([2]);
    expect(document.activeElement).toBe(tiles[2]);
    tiles.forEach((t) => t.remove());
  });
});
