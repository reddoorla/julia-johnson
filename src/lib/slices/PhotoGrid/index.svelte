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
  // density, option C, the same day). No photo opens
  // alone by default any more; the editor's `size: "feature"` still gives one
  // a row of its own.
  const portraitish = (p: { ratio: number }) => p.ratio < 1.2;
  const rows = $derived(
    packRows(
      photos.map((p) => ({
        ratio: ratioOf(p.image.dimensions?.width, p.image.dimensions?.height, 3 / 2),
        feature: p.size === "feature",
      })),
      {
        maxPerRow: 6,
        targets: [5.2, 6],
        maxSum: 6.4,
        // On a phone two neighbours share a line only when they are of a like
        // shape and neither ratio is more than half again the other's: a
        // portrait beside a landscape left the portrait thinner than a third
        // of a 390 screen (100px on Borderlands in the prototype).
        phonePair: () => true,
        phonePairWith: (a, b) =>
          portraitish(a) === portraitish(b) &&
          Math.max(a.ratio, b.ratio) <= 1.5 * Math.min(a.ratio, b.ratio),
        // Even rows: a greedy pass left adidab's last row 393px tall under
        // rows of 190 and 209 at 1280 (review, round 1).
        balance: true,
        // A row fits while its narrowest photo is 120px or wider across the
        // 1216px column at 1280, up to a sum of 7.2: Amazon's fourteen
        // landscapes make four rows (four 16:9s are 292px each), where a
        // flat 6.4 made five, and a portrait among landscapes stays wide.
        rowFits: (items, sum) =>
          sum <= 7.2 &&
          (Math.min(...items.map((p) => p.ratio)) * (1216 - (items.length - 1) * 16)) / sum >= 120,
        // On a tablet a row of five left adidab's narrowest portrait 69px
        // wide across the 704px column at 768, so a row whose narrowest photo
        // would be under 120px breaks onto a second line there.
        tablet: { width: 704, gap: 16, floor: 120 },
      },
    ),
  );
  // The share of the screen a photo takes, for the browser's pick from srcset.
  // 1216px is the content width at max-w-7xl less its gutters.
  // On a tablet a photo shares its half of the row, and on a phone its line.
  const rowSizes = (placed: Placed<{ ratio: number }>, row: Row<{ ratio: number }>) => {
    const { ratio } = placed.item;
    const sumOf = (ps: Placed<{ ratio: number }>[]) => ps.reduce((s, p) => s + p.item.ratio, 0);
    const at = row.items.indexOf(placed);
    const half =
      row.split === undefined
        ? row.items
        : at < row.split
          ? row.items.slice(0, row.split)
          : row.items.slice(row.split);
    const line = row.lines.find((l) => l.includes(placed)) ?? [placed];
    return (
      `(min-width: 1280px) ${Math.ceil((1216 * ratio) / row.sum)}px, ` +
      `(min-width: 1024px) ${Math.ceil((100 * ratio) / row.sum)}vw, ` +
      `(min-width: 768px) ${Math.min(100, Math.ceil((100 * ratio) / sumOf(half)))}vw, ` +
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
  <ContentBand
    sliceType={slice.slice_type}
    variation={slice.variation}
    contentClass="max-w-7xl px-5 py-8 md:px-8 md:py-12"
  >
    {#if slice.primary.heading}
      <h2 class="mb-6 type-banner">{slice.primary.heading}</h2>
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

  <PhotoViewer photos={viewerPhotos} bind:open bind:index={current} />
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
