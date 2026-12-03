<script lang="ts">
  import { isFilled, type Content } from "@prismicio/client";
  import { PrismicImage, type SliceComponentProps } from "@prismicio/svelte";
  import ContentBand from "$lib/components/ContentBand.svelte";
  import MediaRows from "$lib/components/MediaRows.svelte";
  import PhotoViewer from "$lib/components/PhotoViewer.svelte";
  import { packRows, ratioOf, type Placed, type Row } from "$lib/media/rows";
  import { imgix, srcset } from "$lib/utils/image";

  let { slice }: SliceComponentProps<Content.PhotoGridSlice> = $props();

  const photos = $derived((slice.primary.photos ?? []).filter((p) => isFilled.image(p.image)));

  // A crop (portrait, landscape, square) makes an even grid. Its columns step
  // up with the viewport and stop at the editor's choice.
  const columnClasses = {
    "2": "grid-cols-2",
    "3": "grid-cols-2 md:grid-cols-3",
    "4": "grid-cols-2 md:grid-cols-4",
    "6": "grid-cols-2 md:grid-cols-4 xl:grid-cols-6",
  } as const;
  // One cropped photo is a banner across the content width, as before (e).
  const single = $derived(photos.length === 1);
  const columns = $derived(
    single ? "grid-cols-1" : (columnClasses[slice.primary.columns ?? "3"] ?? columnClasses["3"]),
  );
  const aspectClasses = {
    original: "",
    portrait: "aspect-[4/5]",
    landscape: "aspect-[3/2]",
    square: "aspect-square",
  } as const;
  const aspect = $derived(aspectClasses[slice.primary.aspect ?? "original"] ?? "");
  const gridSizes = $derived(
    single ? "100vw" : slice.primary.columns === "2" ? "50vw" : "(min-width: 768px) 25vw, 50vw",
  );

  // "original" keeps each photo's own shape, in justified rows: the photos in
  // a row share one height and take widths that follow their shapes, so
  // nothing is cropped and no column runs short. (The CSS-columns masonry this
  // replaced gave every photo the same weight and left ragged bottoms.) The
  // story opens on one large photo: the first, when it is landscape (a
  // portrait alone stands no larger than in a row, only lonelier), unless the
  // editor sets `size`.
  const rows = $derived(
    packRows(
      photos.map((p, i) => {
        const ratio = ratioOf(p.image.dimensions?.width, p.image.dimensions?.height, 3 / 2);
        const auto = (p.size ?? "auto") === "auto";
        // Two photos share a row rather than a band and one left over.
        const opens = i === 0 && auto && ratio > 1 && photos.length !== 2;
        return { ratio, feature: p.size === "feature" || opens };
      }),
      { maxPerRow: 4, targets: [2.8, 4.2], maxSum: 4.6, phonePair: (p) => p.ratio < 1.2 },
    ),
  );
  // The share of the screen a photo takes, for the browser's pick from srcset.
  // The rows run the window's full width. On a phone a pair splits its line
  // by ratio too.
  const rowSizes = (placed: Placed<{ ratio: number }>, row: Row<{ ratio: number }>) => {
    const { ratio } = placed.item;
    const line = row.lines.find((l) => l.includes(placed)) ?? [placed];
    const lineSum = line.reduce((s, p) => s + p.item.ratio, 0);
    return (
      `(min-width: 768px) ${Math.ceil((100 * ratio) / row.sum)}vw, ` +
      `${Math.min(100, Math.ceil((100 * ratio) / lineSum))}vw`
    );
  };

  // The viewer (defect 5: on Squarespace nothing opened a photo larger).
  // PhotoViewer is a full-screen native <dialog>: focus containment, Escape
  // and focus restore come from the platform; arrows, keys and swipe page it.
  let open = $state(false);
  let current = $state(0);
  const show = (i: number) => {
    current = i;
    open = true;
  };
  const altFor = (i: number) => photos[i]?.image.alt || `Photo ${i + 1} of ${photos.length}`;
  const viewerPhotos = $derived(
    photos.map((p, i) => ({
      src: imgix(p.image.url, { w: 2000 }),
      srcset: srcset(p.image.url, [1200, 2000, 2880]),
      alt: altFor(i),
      caption: p.caption,
    })),
  );
</script>

{#snippet opener(i: number, sizes: string, fill: string)}
  <button
    type="button"
    class="tile block h-full w-full cursor-zoom-in overflow-hidden bg-black/20 {fill}"
    aria-label="Open larger: {altFor(i)}"
    aria-haspopup="dialog"
    onclick={() => show(i)}
  >
    <PrismicImage
      field={photos[i].image}
      alt=""
      widths={[320, 480, 800, 1200, 1600, 2400]}
      {sizes}
      loading="lazy"
      class="h-full w-full object-cover"
    />
  </button>
{/snippet}

{#if photos.length}
  <!-- Edge to edge (Julia's notes, 2026-12-03: "maybe the width margins can
       be removed so photo strips can elongate?"): the photos run the window's
       full width; a heading keeps the text measure. -->
  <ContentBand
    sliceType={slice.slice_type}
    variation={slice.variation}
    contentClass="py-8 md:py-12"
  >
    {#if slice.primary.heading}
      <h2 class="mx-auto mb-6 max-w-7xl px-5 font-heading text-3xl md:px-8 md:text-4xl">
        {slice.primary.heading}
      </h2>
    {/if}
    {#if aspect}
      <ul class="grid gap-1 {columns}">
        {#each photos as _, i (i)}
          <li>{@render opener(i, gridSizes, aspect)}</li>
        {/each}
      </ul>
    {:else}
      <div class="bleed">
        <MediaRows {rows}>
          {#snippet cell(placed, row)}
            {@render opener(placed.index, rowSizes(placed, row), "")}
          {/snippet}
        </MediaRows>
      </div>
    {/if}
  </ContentBand>

  <PhotoViewer photos={viewerPhotos} bind:open bind:index={current} />
{/if}

<style>
  /* Edge to edge, a strip's gap is a hairline's: 4px, so the set reads as
     one strip rather than tiles on a ground. */
  .bleed :global(.media-rows),
  .bleed :global(.media-row) {
    --gap: 4px;
  }
  /* A tile leans in under the pointer, and only when motion is welcome. The
     focus ring is the site's own (app.css), on the button. */
  @media (prefers-reduced-motion: no-preference) {
    .tile :global(img) {
      transition: transform 400ms var(--ease-fast-slow);
    }
    .tile:hover :global(img) {
      transform: scale(1.03);
    }
  }
</style>
