<script lang="ts">
  import { PrismicImage } from "@prismicio/svelte";
  import MediaRows from "$lib/components/MediaRows.svelte";
  import PhotoViewer from "$lib/components/PhotoViewer.svelte";
  import { packRows, ratioOf, type Placed, type Row } from "$lib/media/rows";
  import type { Still } from "$lib/project-stills";
  import { imgix, srcset } from "$lib/utils/image";

  // Every still of a project at once, edge to edge, small enough that the
  // whole set reads as one sheet: her scale and scope first, then any still
  // full screen in the viewer (Julia's notes, 2026-12-03). It is the one
  // overview the three home directions share, so a different mechanism, when
  // her example site arrives, is a change here alone.
  let { stills, title }: { stills: Still[]; title: string } = $props();

  // Short rows: about 7 landscape stills' worth across a wide screen, so
  // 13 stills are two rows and 30 are four or five. The rows run the full
  // window width, so a row's height is the window over its ratio sum:
  // 1280 / 6.5, about 197px.
  const rows = $derived(
    packRows(
      stills.map((s) => ({
        ratio: ratioOf(s.image.dimensions?.width, s.image.dimensions?.height, 3 / 2),
        feature: false,
      })),
      { maxPerRow: 8, targets: [6.5, 7.5], maxSum: 8.5, phonePair: () => true },
    ),
  );
  const sizes = (placed: Placed<{ ratio: number }>, row: Row<{ ratio: number }>) => {
    const line = row.lines.find((l) => l.includes(placed)) ?? [placed];
    const lineSum = line.reduce((s, p) => s + p.item.ratio, 0);
    return (
      `(min-width: 768px) ${Math.ceil((100 * placed.item.ratio) / row.sum)}vw, ` +
      `${Math.min(100, Math.ceil((100 * placed.item.ratio) / lineSum))}vw`
    );
  };

  let open = $state(false);
  let current = $state(0);
  const altFor = (i: number) => stills[i]?.image.alt || `Still ${i + 1} of ${stills.length}`;
  const viewerPhotos = $derived(
    stills.map((s, i) => ({
      src: imgix(s.image.url, { w: 2000 }),
      srcset: srcset(s.image.url, [1200, 2000, 2880]),
      alt: altFor(i),
      caption: s.caption,
    })),
  );
  const headingId = $props.id();
</script>

<section class="project-overview w-full py-6 md:py-8" aria-labelledby={headingId}>
  <div class="mx-auto mb-3 flex max-w-7xl items-baseline justify-between px-5 md:mb-4 md:px-8">
    <h2 id={headingId} class="font-body text-ui text-ink-muted">
      {stills.length} stills<span class="sr-only">, {title}</span>
    </h2>
    <p class="text-ui text-ink-muted" aria-hidden="true">Select any to view full screen</p>
  </div>
  <MediaRows {rows} class="overview-rows">
    {#snippet cell(placed, row)}
      <button
        type="button"
        class="tile block h-full w-full cursor-zoom-in overflow-hidden bg-black/20"
        aria-label="View full screen: {altFor(placed.index)}"
        aria-haspopup="dialog"
        data-testid="overview-still"
        onclick={() => {
          current = placed.index;
          open = true;
        }}
      >
        <PrismicImage
          field={stills[placed.index].image}
          alt=""
          widths={[240, 360, 480, 720, 960]}
          sizes={sizes(placed, row)}
          loading="lazy"
          class="h-full w-full object-cover"
        />
      </button>
    {/snippet}
  </MediaRows>
</section>

<PhotoViewer photos={viewerPhotos} bind:open bind:index={current} label="{title}, stills" />

<style>
  /* A contact sheet's gap: tight, so the set reads as one piece. */
  .project-overview :global(.overview-rows),
  .project-overview :global(.overview-rows .media-row) {
    --gap: 4px;
  }
  @media (prefers-reduced-motion: no-preference) {
    .tile :global(img) {
      transition:
        transform 400ms var(--ease-fast-slow),
        opacity 200ms;
    }
    .tile:hover :global(img) {
      transform: scale(1.03);
    }
  }
</style>
