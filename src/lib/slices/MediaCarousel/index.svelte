<script lang="ts">
  import { isFilled, type Content } from "@prismicio/client";
  import { PrismicImage, PrismicLink, type SliceComponentProps } from "@prismicio/svelte";
  import ContentBand from "$lib/components/ContentBand.svelte";
  import Slider from "$lib/components/Slider.svelte";

  let { slice }: SliceComponentProps<Content.MediaCarouselSlice> = $props();
  const slides = $derived((slice.primary.slides ?? []).filter((s) => isFilled.image(s.image)));
</script>

{#if slides.length}
  <ContentBand
    sliceType={slice.slice_type}
    variation={slice.variation}
    contentClass="max-w-7xl px-5 py-8 md:px-8 md:py-12"
  >
    <Slider
      itemCount={slides.length}
      label={slice.primary.label || "Gallery"}
      cardsPerView={2}
      arrowClass="min-h-11 min-w-11 text-white! hover:bg-white/10 [&_svg]:stroke-coat"
      pauseClass="min-h-11 min-w-11 text-white! hover:bg-white/10"
      dotClass="bg-white/40"
      activeDotClass="bg-coat"
    >
      {#snippet children({ index }: { index: number })}
        {@const s = slides[index]}
        <figure class="flex flex-col gap-3">
          {#if isFilled.link(s.link)}
            <PrismicLink
              field={s.link}
              class="block"
              aria-label={s.caption || s.image.alt || `Slide ${index + 1}`}
            >
              <PrismicImage
                field={s.image}
                widths={[480, 800, 1200]}
                alt={s.caption ? "" : undefined}
                class="aspect-video h-auto w-full object-cover"
              />
            </PrismicLink>
          {:else}
            <PrismicImage
              field={s.image}
              widths={[480, 800, 1200]}
              class="aspect-video h-auto w-full object-cover"
            />
          {/if}
          {#if s.caption}
            <figcaption class="font-heading text-xl leading-tight md:text-2xl">
              {s.caption}
            </figcaption>
          {/if}
        </figure>
      {/snippet}
    </Slider>
  </ContentBand>
{/if}
