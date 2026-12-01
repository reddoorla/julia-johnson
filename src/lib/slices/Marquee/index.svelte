<script lang="ts">
  import type { Content } from "@prismicio/client";
  import type { SliceComponentProps } from "@prismicio/svelte";
  import Pause from "@lucide/svelte/icons/pause";
  import PlayIcon from "@lucide/svelte/icons/play";
  import { reducedMotion } from "$lib/transitions";

  let { slice }: SliceComponentProps<Content.MarqueeSlice> = $props();

  // The words exist once for a screen reader; the scrolling copies are
  // aria-hidden. Motion stops under prefers-reduced-motion, and the visitor
  // can pause it (WCAG 2.2.2: anything that moves for more than five seconds
  // beside other content needs a way to stop it).
  let paused = $state(false);
  const moving = $derived(!$reducedMotion && !paused);
  const copies = 8;
</script>

{#if slice.primary.text}
  <section
    data-slice-type={slice.slice_type}
    data-slice-variation={slice.variation}
    class="relative w-full overflow-hidden border-y border-bone/30 py-4 md:py-6"
  >
    <p class="sr-only">{slice.primary.text}</p>
    <div class="marquee-track flex w-max" data-moving={moving} aria-hidden="true">
      {#each [0, 1] as half (half)}
        <div class="flex shrink-0">
          {#each Array(copies) as _, i (i)}
            <span class="px-6 font-heading text-4xl whitespace-nowrap italic md:text-6xl">
              {slice.primary.text}
            </span>
          {/each}
        </div>
      {/each}
    </div>
    {#if !$reducedMotion}
      <button
        type="button"
        class="absolute top-1/2 right-2 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-charcoal/80 text-bone"
        aria-label={paused ? "Play scrolling text" : "Pause scrolling text"}
        onclick={() => (paused = !paused)}
      >
        {#if paused}<PlayIcon size={18} aria-hidden="true" />{:else}<Pause
            size={18}
            aria-hidden="true"
          />{/if}
      </button>
    {/if}
  </section>
{/if}

<style>
  .marquee-track[data-moving="true"] {
    animation: marquee 40s linear infinite;
  }
  @keyframes marquee {
    to {
      transform: translateX(-50%);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .marquee-track {
      animation: none !important;
    }
  }
</style>
