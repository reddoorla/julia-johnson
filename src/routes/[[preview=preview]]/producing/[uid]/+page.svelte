<script lang="ts">
  import { isFilled } from "@prismicio/client";
  import { PrismicImage, SliceZone } from "@prismicio/svelte";
  import ArrowLeft from "@lucide/svelte/icons/arrow-left";
  import ArrowRight from "@lucide/svelte/icons/arrow-right";
  import CaseTitle from "$lib/components/CaseTitle.svelte";
  import { components } from "$lib/slices";

  let { data } = $props();
  const thumbnail = $derived(data.page.data.thumbnail);
</script>

<!-- The story opens on its picture and its name: the Producing grid's
     thumbnail runs edge to edge, and the title is visible (it was a
     visually hidden <h1>; the page opened on a slice). -->
<header class="mx-auto w-full max-w-[120rem]">
  {#if isFilled.image(thumbnail)}
    <PrismicImage
      field={thumbnail}
      widths={[640, 960, 1280, 1920, 2560]}
      sizes="100vw"
      loading="eager"
      fetchpriority="high"
      class="block aspect-[4/3] w-full object-cover md:aspect-[21/9] md:max-h-[72svh]"
    />
  {/if}
  <div class="mx-auto max-w-7xl px-5 pt-8 md:px-8 md:pt-12">
    <!-- A way back: the story had Previous and Next but nothing to the list. -->
    <a
      href="/producing"
      class="inline-flex items-center gap-2 text-ui text-ink-muted hover:text-white"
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
<SliceZone slices={data.page.data.slices} {components} />

<!-- Always here: "All case studies" is the way back even for a story that
     is not in the grid's order (no Previous or Next). -->
<nav aria-label="More case studies" class="border-t border-white/30">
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
      class="text-ui text-ink-muted underline underline-offset-4 hover:text-white"
      data-testid="case-all"
    >
      All case studies
    </a>
  </p>
</nav>
