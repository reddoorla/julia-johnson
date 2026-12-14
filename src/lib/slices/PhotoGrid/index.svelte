<script lang="ts">
  import { gridHeaderClass, isGridIntro } from "$lib/utils/headerFace";
  import { isFilled, type Content } from "@prismicio/client";
  import { PrismicImage, type SliceComponentProps } from "@prismicio/svelte";
  import ContentBand from "$lib/components/ContentBand.svelte";
  import MediaRows from "$lib/components/MediaRows.svelte";
  import PhotoViewer from "$lib/components/PhotoViewer.svelte";
  import { packRows, ratioOf, type Placed, type Row } from "$lib/media/rows";
  import { photoRowOptions } from "$lib/media/photo-rows";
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
    single
      ? "(min-width: 1280px) 1216px, 100vw"
      : slice.primary.columns === "2"
        ? "50vw"
        : "(min-width: 768px) 25vw, 50vw",
  );

  // "original" keeps each photo's own shape, in justified rows: the photos in
  // a row share one height and take widths that follow their shapes, so
  // nothing is cropped and no column runs short. (The CSS-columns masonry this
  // replaced gave every photo the same weight and left ragged bottoms.)
  // Rows are dense: up to six photos, packed into even rows near a ratio sum
  // of 5.6 (three or four landscapes, or six portraits), none with a photo
  // under 120px wide at 1280, so a gallery reads as a spread rather than an
  // endless scroll (Julia's email of 2026-12-08; the operator chose this
  // density, option C, the same day). No photo opens alone by default any
  // more; the editor's `size: "feature"` still gives one a row of its own.
  // The packing itself is $lib/media/photo-rows.
  const rows = $derived(
    packRows(
      photos.map((p) => ({
        ratio: ratioOf(p.image.dimensions?.width, p.image.dimensions?.height, 3 / 2),
        feature: p.size === "feature",
      })),
      photoRowOptions,
    ),
  );
  // The share of the screen a photo takes, for the browser's pick from srcset.
  // 1216px is the content width at max-w-7xl less its gutters.
  // From 768 to 1279 a photo shares its tablet row, and on a phone its line.
  const rowSizes = (placed: Placed<{ ratio: number }>, row: Row<{ ratio: number }>) => {
    const { ratio } = placed.item;
    const sumOf = (ps: Placed<{ ratio: number }>[]) => ps.reduce((s, p) => s + p.item.ratio, 0);
    const line = row.lines.find((l) => l.includes(placed)) ?? [placed];
    return (
      `(min-width: 1280px) ${Math.ceil((1216 * ratio) / row.sum)}px, ` +
      `(min-width: 1024px) ${Math.min(100, Math.ceil((100 * ratio) / (placed.tiers[1]?.sum ?? row.sum)))}vw, ` +
      `(min-width: 768px) ${Math.min(100, Math.ceil((100 * ratio) / (placed.tiers[0]?.sum ?? row.sum)))}vw, ` +
      `${Math.min(100, Math.ceil((100 * ratio) / sumOf(line)))}vw`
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
  // Each photo's tile, so closing the viewer puts focus on the tile of the
  // photo then on show, not the one that opened it (#11).
  const tiles: HTMLButtonElement[] = [];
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
    bind:this={tiles[i]}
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
  <ContentBand
    sliceType={slice.slice_type}
    variation={slice.variation}
    contentClass="@container max-w-7xl px-5 py-8 md:px-8 md:py-12"
  >
    {#if slice.primary.heading}
      <!-- A name is a section header, left-aligned in the display capitals; a
         sentence is intermediary copy, centred in the body face like a title
         block's text (`gridHeaderClass`). -->
      <h2
        class="mb-6 {gridHeaderClass(slice.primary.heading)} {isGridIntro(slice.primary.heading)
          ? 'mx-auto max-w-3xl text-center'
          : ''}"
        aria-label={slice.primary.heading}
      >
        {slice.primary.heading}
      </h2>
    {/if}
    {#if aspect}
      <ul class="grid gap-3 md:gap-4 {columns}">
        {#each photos as _, i (i)}
          <li>{@render opener(i, gridSizes, aspect)}</li>
        {/each}
      </ul>
    {:else}
      <MediaRows {rows}>
        {#snippet cell(placed, row)}
          {@render opener(placed.index, rowSizes(placed, row), "")}
        {/snippet}
      </MediaRows>
    {/if}
  </ContentBand>

  <PhotoViewer
    photos={viewerPhotos}
    bind:open
    bind:index={current}
    focusOnClose={(i) => tiles[i]}
  />
{/if}

<style>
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
