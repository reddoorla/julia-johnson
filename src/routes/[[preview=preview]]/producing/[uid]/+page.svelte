<script lang="ts">
  import { isFilled } from "@prismicio/client";
  import { PrismicImage, SliceZone } from "@prismicio/svelte";
  import ArrowLeft from "@lucide/svelte/icons/arrow-left";
  import ArrowRight from "@lucide/svelte/icons/arrow-right";
  import CaseTitle from "$lib/components/CaseTitle.svelte";
  import { components } from "$lib/slices";

  let { data } = $props();
  const thumbnail = $derived(data.page.data.thumbnail);
  // Read only inside isFilled.image, where Prismic always gives dimensions
  // (PrismicImage itself reads them unguarded); the null is for the type.
  const ratio = $derived(
    thumbnail.dimensions ? thumbnail.dimensions.width / thumbnail.dimensions.height : null,
  );
  // The width the picture renders at (the class below), so the browser picks
  // a rendition no larger than it needs: 960 for 769px at 1024, not 1280.
  const sizes = $derived.by(() => {
    if (!ratio) return "100vw";
    const svh = (72 * ratio).toFixed(2);
    const band = ((100 * 9 * ratio) / 21).toFixed(2);
    return `(min-width: 48rem) min(100vw, 120rem, ${svh}svh, ${band}vw), min(100vw, ${svh}svh)`;
  });
</script>

<!-- The story opens on its picture and its name, and the title is visible
     (it was a visually hidden <h1>; the page opened on a slice).
     The picture is whole, at its own shape: her thumbnails are wide art with
     titles baked in, and the 4:3 phone crop and the 21:9 desktop crop both
     cut them (2026-12-02). On a phone it runs edge to edge, never taller than
     72svh. From md it is never taller than the old 21:9 band (capped at
     72svh). For any picture narrower than 21:9 (all of hers) that is the old
     band's height, so the title sits where it did, and a 16:9 picture is
     narrower and centred instead of cropped. -->
<header class="mx-auto w-full max-w-[120rem]">
  {#if isFilled.image(thumbnail)}
    <PrismicImage
      field={thumbnail}
      widths={[640, 960, 1280, 1920, 2560]}
      {sizes}
      loading="eager"
      fetchpriority="high"
      style="--r: {ratio}"
      class="mx-auto block aspect-(--r) h-auto w-[min(100%,72svh*var(--r))] object-contain md:w-[min(100%,72svh*var(--r),100%*9/21*var(--r))]"
    />
  {/if}
  <!-- @container: the display title sizes to this column (app.css). -->
  <div class="@container mx-auto max-w-7xl px-5 pt-8 md:px-8 md:pt-12">
    <!-- A way back: the story had Previous and Next but nothing to the list. -->
    <a
      href="/producing"
      class="inline-flex items-center gap-2 text-ui text-ink-muted hover:text-ink"
      data-testid="case-back"
    >
      <ArrowLeft size={14} class="stroke-coat" aria-hidden="true" /> Producing
    </a>
    <!-- Named with her title as written: Chrome puts the display face's
         capitals (a text-transform) into a name from content. -->
    <h1 class="mt-6" aria-label={data.title || undefined}>
      <CaseTitle title={data.title} displayClass="type-display" headingClass="type-banner" />
    </h1>
  </div>
</header>
<SliceZone slices={data.page.data.slices} {components} />

<!-- Always here: "All case studies" is the way back even for a story that
     is not in the grid's order (no Previous or Next). -->
<nav aria-label="More case studies" class="border-t border-ink/30">
  {#if data.prev || data.next}
    <ul class="mx-auto grid max-w-7xl gap-8 sm:grid-cols-2 sm:gap-4 px-5 py-8 md:px-8 md:py-12">
      <!-- Each item only with its link: an empty one took a row (and a gap)
           once they stack, and read as a blank list item. Next keeps the
           right-hand column from sm when there is no Previous. -->
      <!-- @container: a short title sizes to its column (app.css). -->
      {#if data.prev}
        <li class="@container">
          <a
            href={data.prev.href}
            rel="prev"
            aria-label="Previous: {data.prev.title}"
            class="group flex flex-col gap-2"
            data-testid="case-prev"
          >
            <span class="flex items-center gap-2 text-ui text-ink-muted">
              <ArrowLeft size={14} class="stroke-coat" aria-hidden="true" /> Previous
            </span>
            <span>
              <CaseTitle
                title={data.prev.title}
                nameClass="group-hover:underline"
                displayClass="type-display-card"
              />
            </span>
          </a>
        </li>
      {/if}
      {#if data.next}
        <li class="@container sm:col-start-2 sm:text-right">
          <a
            href={data.next.href}
            rel="next"
            aria-label="Next: {data.next.title}"
            class="group flex flex-col gap-2 sm:items-end"
            data-testid="case-next"
          >
            <span class="flex items-center gap-2 text-ui text-ink-muted">
              Next <ArrowRight size={14} class="stroke-coat" aria-hidden="true" />
            </span>
            <span>
              <CaseTitle
                title={data.next.title}
                nameClass="group-hover:underline"
                displayClass="type-display-card"
              />
            </span>
          </a>
        </li>
      {/if}
    </ul>
  {/if}
  <p
    class="mx-auto max-w-7xl px-5 pb-10 text-center md:px-8 md:pb-14 {data.prev || data.next
      ? ''
      : 'pt-10 md:pt-14'}"
  >
    <a
      href="/producing"
      class="text-ui text-ink-muted underline underline-offset-4 hover:text-ink"
      data-testid="case-all"
    >
      All case studies
    </a>
  </p>
</nav>
