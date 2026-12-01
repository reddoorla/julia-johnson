// Shared builders for the slice tests. Not a slice: the slice index lists
// directories with a model.json, and this is a file.
export const rt = (...paragraphs: string[]) =>
  paragraphs.map((text) => ({ type: "paragraph", text, spans: [] }));

export const img = (alt = "", w = 1600, h = 1067, name = "photo.jpg") => ({
  url: `https://images.prismic.io/julia-johnson/${name}?auto=format`,
  alt,
  copyright: null,
  dimensions: { width: w, height: h },
  id: name,
  edit: { x: 0, y: 0, zoom: 1, background: "transparent" },
});

export const media = (url: string) => ({
  link_type: "Media",
  kind: "file",
  url,
  name: "v.mp4",
  size: "1",
});

export const slice = (slice_type: string, primary: Record<string, unknown>) =>
  ({
    slice_type,
    variation: "default",
    primary,
    items: [],
    id: `${slice_type}$1`,
    slice_label: null,
  }) as never;

export const ctx = { slices: [], index: 0, context: {} } as const;

/** jsdom lacks the Web Animations API that Svelte transitions call (as in
 *  slices/Accordion/Accordion.test.ts). Call from beforeAll. */
export function stubAnimate() {
  if (!Element.prototype.animate) {
    Element.prototype.animate = () =>
      ({
        cancel: () => {},
        finished: Promise.resolve(),
        onfinish: null,
        play: () => {},
        pause: () => {},
      }) as unknown as Animation;
  }
}
