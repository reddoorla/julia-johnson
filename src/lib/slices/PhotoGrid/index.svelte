<script lang="ts">
  import { isFilled, type Content } from "@prismicio/client";
  import { PrismicImage, type SliceComponentProps } from "@prismicio/svelte";
  import ChevronLeft from "@lucide/svelte/icons/chevron-left";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import ContentBand from "$lib/components/ContentBand.svelte";
  import Modal from "$lib/components/Modal.svelte";
  import { imgix } from "$lib/utils/image";

  let { slice }: SliceComponentProps<Content.PhotoGridSlice> = $props();

  const photos = $derived((slice.primary.photos ?? []).filter((p) => isFilled.image(p.image)));

  // Columns step up with the viewport and stop at the editor's choice: the
  // 30-portrait Nairobi grid is 2 at 390, 4 at md and 6 at xl.
  const columnClasses = {
    "2": "grid-cols-2",
    "3": "grid-cols-2 md:grid-cols-3",
    "4": "grid-cols-2 md:grid-cols-4",
    "6": "grid-cols-2 md:grid-cols-4 xl:grid-cols-6",
  } as const;
  // "original" keeps each photo's own shape, so a grid row would be as tall as
  // its tallest photo and leave gaps under the landscape ones (ADIDAB's mix of
  // portraits and landscapes did). Those grids pack as CSS columns instead.
  const masonryClasses = {
    "2": "columns-2",
    "3": "columns-2 md:columns-3",
    "4": "columns-2 md:columns-4",
    "6": "columns-2 md:columns-4 xl:columns-6",
  } as const;
  const choice = $derived(slice.primary.columns ?? "3");
  const columns = $derived(columnClasses[choice] ?? columnClasses["3"]);
  const masonry = $derived(masonryClasses[choice] ?? masonryClasses["3"]);
  const aspectClasses = {
    original: "",
    portrait: "aspect-[4/5]",
    landscape: "aspect-[3/2]",
    square: "aspect-square",
  } as const;
  const aspect = $derived(aspectClasses[slice.primary.aspect ?? "original"] ?? "");
  // One photo is a banner: it spans the content width whatever the columns say.
  const single = $derived(photos.length === 1);
  const listClass = $derived(
    single
      ? "grid grid-cols-1"
      : aspect
        ? `grid gap-2 md:gap-4 ${columns}`
        : `gap-2 md:gap-4 ${masonry}`,
  );
  const itemClass = $derived(!single && !aspect ? "mb-2 break-inside-avoid md:mb-4" : "");
  const sizes = $derived(
    single
      ? "(min-width: 1280px) 1216px, 100vw"
      : slice.primary.columns === "2"
        ? "50vw"
        : "(min-width: 768px) 25vw, 50vw",
  );

  // The lightbox (defect 5: on Squarespace nothing opened a photo larger).
  // Modal.svelte is a native <dialog>: focus containment, Escape and focus
  // restore come from the platform. The arrows are this slice's own.
  let open = $state(false);
  let current = $state(0);
  const photo = $derived(photos[current]);
  const show = (i: number) => {
    current = i;
    open = true;
  };
  const step = (by: number) => {
    if (!photos.length) return;
    current = (current + by + photos.length) % photos.length;
  };
  function onkeydown(e: KeyboardEvent) {
    if (!open) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      step(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      step(-1);
    }
  }
  const altFor = (i: number) => photos[i]?.image.alt || `Photo ${i + 1} of ${photos.length}`;
</script>

<svelte:window {onkeydown} />

{#if photos.length}
  <ContentBand
    sliceType={slice.slice_type}
    variation={slice.variation}
    contentClass="max-w-7xl px-5 py-8 md:px-8 md:py-12"
  >
    {#if slice.primary.heading}
      <h2 class="mb-6 font-heading text-3xl md:text-4xl">{slice.primary.heading}</h2>
    {/if}
    <ul class={listClass}>
      {#each photos as item, i (i)}
        <li class={itemClass}>
          <button
            type="button"
            class="block w-full cursor-zoom-in overflow-hidden bg-black/20 {aspect}"
            aria-label="Open larger: {altFor(i)}"
            aria-haspopup="dialog"
            onclick={() => show(i)}
          >
            <PrismicImage
              field={item.image}
              alt=""
              widths={[320, 480, 800, 1200, 1600, 2400]}
              {sizes}
              loading="lazy"
              class="h-full w-full {aspect ? 'object-cover' : 'h-auto'}"
            />
          </button>
        </li>
      {/each}
    </ul>
  </ContentBand>

  <!-- The viewer opens wider than Modal's default 32rem: "Open larger" has to
       be larger than the tile, and a single-photo banner is 1216px wide.
       The photo's cap is the panel's height (Modal: 90vh; dvh here, which is
       never larger) less 11rem: padding 4, gap 0.75, one caption line 1.25,
       mt-4 1 and the arrows 2.75 make 9.75rem, and the rest allows a second
       caption line. Previous/Next then stay inside the panel unscrolled. -->
  <Modal bind:open label="Photo viewer" dialogClass="max-w-[min(96vw,100rem)]">
    {#if photo}
      <figure class="flex flex-col items-center gap-3">
        <img
          src={imgix(photo.image.url, { w: 2000 })}
          alt={altFor(current)}
          class="max-h-[calc(90dvh-11rem)] w-auto max-w-full object-contain"
        />
        <figcaption class="text-sm text-secondary">
          {#if photo.caption}{photo.caption} ·
          {/if}<span aria-live="polite">{current + 1} / {photos.length}</span>
        </figcaption>
      </figure>
      {#if photos.length > 1}
        <div class="mt-4 flex justify-center gap-4">
          <button
            type="button"
            class="flex size-11 cursor-pointer items-center justify-center rounded-full bg-charcoal text-bone focus-visible:outline-charcoal"
            aria-label="Previous photo"
            onclick={() => step(-1)}
          >
            <ChevronLeft size={22} aria-hidden="true" />
          </button>
          <button
            type="button"
            class="flex size-11 cursor-pointer items-center justify-center rounded-full bg-charcoal text-bone focus-visible:outline-charcoal"
            aria-label="Next photo"
            onclick={() => step(1)}
          >
            <ChevronRight size={22} aria-hidden="true" />
          </button>
        </div>
      {/if}
    {/if}
  </Modal>
{/if}
