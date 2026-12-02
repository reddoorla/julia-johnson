<script lang="ts">
  import { isFilled } from "@prismicio/client";
  import { PrismicImage, SliceZone } from "@prismicio/svelte";
  import ArrowLeft from "@lucide/svelte/icons/arrow-left";
  import ArrowRight from "@lucide/svelte/icons/arrow-right";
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
  <div class="mx-auto max-w-7xl px-5 pt-10 md:px-8 md:pt-16">
    <h1 class="max-w-[22ch] font-heading text-[2.125rem] leading-[1.05] md:text-[2.75rem]">
      {data.title}
    </h1>
  </div>
</header>
<SliceZone slices={data.page.data.slices} {components} />

{#if data.prev || data.next}
  <nav aria-label="More case studies" class="border-t border-bone/30">
    <ul class="mx-auto grid max-w-7xl grid-cols-2 gap-4 px-5 py-8 md:px-8 md:py-12">
      <li>
        {#if data.prev}
          <a
            href={data.prev.href}
            rel="prev"
            class="group flex flex-col gap-2"
            data-testid="case-prev"
          >
            <span class="flex items-center gap-2 text-xs tracking-widest text-bone-muted uppercase">
              <ArrowLeft size={14} class="stroke-rust" aria-hidden="true" /> Previous
            </span>
            <span class="font-heading text-xl leading-tight group-hover:underline md:text-2xl">
              {data.prev.title}
            </span>
          </a>
        {/if}
      </li>
      <li class="text-right">
        {#if data.next}
          <a
            href={data.next.href}
            rel="next"
            class="group flex flex-col items-end gap-2"
            data-testid="case-next"
          >
            <span class="flex items-center gap-2 text-xs tracking-widest text-bone-muted uppercase">
              Next <ArrowRight size={14} class="stroke-rust" aria-hidden="true" />
            </span>
            <span class="font-heading text-xl leading-tight group-hover:underline md:text-2xl">
              {data.next.title}
            </span>
          </a>
        {/if}
      </li>
    </ul>
  </nav>
{/if}
