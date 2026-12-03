import { isFilled, type ImageField } from "@prismicio/client";

// A project's stills, gathered from every PhotoGrid slice on it, in page
// order. The case study opens on all of them at once, as one overview
// (ProjectOverview.svelte), the way Julia's notes ask: "showcase scale and
// scope and then let people click into something if they want to see it full
// screen" (2026-12-03). The overview is the one place a project's photos are
// laid out, so the PhotoGrid slices it gathers leave the story below it.

export interface Still {
  image: ImageField & { url: string };
  caption: string | null;
}

/** The fewest stills worth an overview. One photo is a picture, not a scope:
 *  a project with fewer keeps its PhotoGrid slices where its editor put them. */
export const OVERVIEW_MIN = 2;

type SliceLike = {
  slice_type: string;
  primary?: Record<string, unknown> | null;
};

type PhotoRow = { image?: ImageField | null; caption?: string | null };

/** Every filled photo of every PhotoGrid slice, in page order. */
export function stillsOf(slices: readonly SliceLike[] | null | undefined): Still[] {
  const out: Still[] = [];
  for (const slice of slices ?? []) {
    if (slice.slice_type !== "photo_grid") continue;
    const photos = (slice.primary?.photos ?? []) as PhotoRow[];
    for (const p of photos) {
      if (p?.image && isFilled.image(p.image)) {
        out.push({ image: p.image as Still["image"], caption: p.caption ?? null });
      }
    }
  }
  return out;
}

/** The story under the overview: the slices without the PhotoGrids the
 *  overview already shows. With no overview, the slices as they are. */
export function storyOf<T extends SliceLike>(slices: readonly T[], stills: readonly Still[]): T[] {
  if (stills.length < OVERVIEW_MIN) return [...slices];
  return slices.filter((s) => s.slice_type !== "photo_grid");
}
