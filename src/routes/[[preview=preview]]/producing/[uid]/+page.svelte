<script lang="ts">
  import { isFilled } from "@prismicio/client";
  import { PrismicImage, SliceZone } from "@prismicio/svelte";
  import ArrowLeft from "@lucide/svelte/icons/arrow-left";
  import ArrowRight from "@lucide/svelte/icons/arrow-right";
  import CaseTitle from "$lib/components/CaseTitle.svelte";
  import ProjectOverview from "$lib/components/ProjectOverview.svelte";
  import { components } from "$lib/slices";
  import { OVERVIEW_MIN, stillsOf, storyOf } from "$lib/project-stills";

  let { data } = $props();
  // All the project's stills at once, under its title; the PhotoGrids they
  // came from leave the story below (src/lib/project-stills.ts).
  const stills = $derived(stillsOf(data.page.data.slices));
  const overview = $derived(stills.length >= OVERVIEW_MIN);
  const story = $derived(storyOf(data.page.data.slices, stills));
  const thumbnail = $derived(data.page.data.thumbnail);
  // Read only inside isFilled.image, where Prismic always gives dimensions
  // (PrismicImage itself reads them unguarded); the null is for the type.
  const ratio = $derived(
    thumbnail.dimensions ? thumbnail.dimensions.width / thumbnail.dimensions.height : null,
  );
  // The width the picture renders at (the class below), so the browser picks
  // a rendition no larger than it needs: 960 for 769px at 1024, not 1280.
  // With an overview the cover is shorter (44svh, not 72), so the stills
  // start on the first screen.
  const cap = $derived(overview ? 44 : 72);
  const sizes = $derived.by(() => {
    if (!ratio) return "100vw";
    const svh = (cap * ratio).toFixed(2);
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
      style="--r: {ratio}; --cap: {cap}svh"
      class="mx-auto block aspect-(--r) h-auto w-[min(100%,var(--cap)*var(--r))] object-contain md:w-[min(100%,var(--cap)*var(--r),100%*9/21*var(--r))]"
    />
  {/if}
  <div class="mx-auto max-w-7xl px-5 pt-8 md:px-8 md:pt-12">
    <!-- A way back: the story had Previous and Next but nothing to the list. -->
    <a
      href="/producing"
      class="inline-flex items-center gap-2 text-ui text-ink-muted hover:text-ink"
      data-testid="case-back"
    >
      <ArrowLeft size={14} class="stroke-coat" aria-hidden="true" /> Producing
    </a>
    <h1 class="mt-6">
      <CaseTitle
        title={data.title}
        nameClass="max-w-[22ch] font-heading text-title-sm sm:text-title"
      />
    </h1>
  </div>
</header>
{#if overview}
  <ProjectOverview {stills} title={data.title} />
{/if}
<SliceZone slices={story} {components} />

<!-- Always here: "All case studies" is the way back even for a story that
     is not in the grid's order (no Previous or Next). -->
<nav aria-label="More case studies" class="border-t border-ink/30">
  {#if data.prev || data.next}
    <ul class="mx-auto grid max-w-7xl gap-8 sm:grid-cols-2 sm:gap-4 px-5 py-8 md:px-8 md:py-12">
      <!-- Each item only with its link: an empty one took a row (and a gap)
           once they stack, and read as a blank list item. Next keeps the
           right-hand column from sm when there is no Previous. -->
      {#if data.prev}
        <li>
          <a
            href={data.prev.href}
            rel="prev"
            class="group flex flex-col gap-2"
            data-testid="case-prev"
          >
            <span class="flex items-center gap-2 text-ui text-ink-muted">
              <ArrowLeft size={14} class="stroke-coat" aria-hidden="true" /> Previous
            </span>
            <span>
              <CaseTitle
                title={data.prev.title}
                nameClass="font-heading text-subheading group-hover:underline"
              />
            </span>
          </a>
        </li>
      {/if}
      {#if data.next}
        <li class="sm:col-start-2 sm:text-right">
          <a
            href={data.next.href}
            rel="next"
            class="group flex flex-col gap-2 sm:items-end"
            data-testid="case-next"
          >
            <span class="flex items-center gap-2 text-ui text-ink-muted">
              Next <ArrowRight size={14} class="stroke-coat" aria-hidden="true" />
            </span>
            <span>
              <CaseTitle
                title={data.next.title}
                nameClass="font-heading text-subheading group-hover:underline"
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
